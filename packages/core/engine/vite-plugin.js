// ── Dev-server side of the display: relays `npm run play`'s clock to the page
// (POST /__engine from headless.mjs, GET for a page that opens mid-song), the page's transport commands to
// `play` (POST /__control from the page, GET from headless.mjs), tells the page which git branch the project is on
// (GET /__branch, then a `studio:branch` message when it changes), and hot-swaps every index.js

import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import dgram from 'node:dgram'
import { readBranch, sameBranch } from './branch.mjs'
import { decode, message } from './osc.mjs'

const TRACK_ENTRY = /\/tracks\/([^/]+)\/index\.js$/
const VIRTUAL_TRACKS = 'virtual:d-studio-tracks'
const RESOLVED_VIRTUAL_TRACKS = '\0' + VIRTUAL_TRACKS

// the furthest bar a command may name: no song is this long, and it keeps a stray number out of the scheduler
const MAX_BAR = 100000
const isBar = (v) => typeof v === 'number' && v >= 0 && v <= MAX_BAR
const isWholeBar = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_BAR
const wholeBar = { ok: isWholeBar, hint: `a whole bar, 0 to ${MAX_BAR}` }
/**
 * What the page may ask `play` to do: each command, the fields it carries (null: none) each with its check, and
 * `check`, for what the fields must be together. `play` checks again what only it can know (the song's length).
 *
 * @type {Record<string, null | {
 *   fields: Record<string, { ok: (v: unknown) => boolean, hint: string }>,
 *   check?: (args: Record<string, any>) => boolean,
 *   hint?: string,
 * }>}
 */
const COMMANDS = {
  play: null,
  pause: null,
  seek: { fields: { bar: { ok: isBar, hint: `a bar, 0 to ${MAX_BAR}` } } },
  loop: { fields: { on: { ok: (v) => typeof v === 'boolean', hint: 'true or false' } } },
  region: { fields: { from: wholeBar, to: wholeBar }, check: (a) => a.to > a.from, hint: '"to" after "from"' },
  clearRegion: null,
}
const CONTROL_HEADER = 'x-d-studio'
// a command nobody picked up in this long (no `play` running) is dropped, not carried out much later
const COMMAND_TTL_MS = 2000
const QUEUE_MAX = 16

/**
 * The d-studio Vite plugin: the engine's clock for the display, hot-swap for every index.js,
 * and a virtual module listing the project's tracks (the display's own HTML lives in the
 * package, not next to the project's tracks/, so a plain `import.meta.glob` can't find them).
 *
 * @param {{ projectDir?: string }} [options] where tracks/ lives; defaults to `process.cwd()`
 * @returns {import('vite').Plugin}
 */
export function studio({ projectDir = process.cwd() } = {}) {
  let last = null
  /** @type {{ command: string, args: Record<string, unknown>, at: number }[]} */
  let queue = []

  return {
    name: 'dub-studio',

    resolveId(id) {
      if (id === VIRTUAL_TRACKS) return RESOLVED_VIRTUAL_TRACKS
    },

    load(id) {
      if (id !== RESOLVED_VIRTUAL_TRACKS) return
      const dir = join(projectDir, 'tracks')
      const names = existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()) : []
      const entries = names.map(
        (d) => `${JSON.stringify(d.name)}: () => import(${JSON.stringify(`/@fs/${join(dir, d.name, 'index.js')}`)})`,
      )
      return `export const TRACKS = {${entries.join(',')}}\n`
    },

    configureServer(server) {
      // the spatial view's field: superdirt/space.scd sends /field (13 floats per orbit: ten field products, then three band powers; 60 Hz) here as UDP;
      // it goes on to the page as it comes. Not listening is fine: it then follows the score.
      // The same port carries /meter (superdirt/master.scd): peak before and after the limiter, and loudness; 4 Hz
      const port = Number(process.env.DSTUDIO_FIELD_PORT ?? 57130)
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true })
      sock.on('error', (err) => server.config.logger.warn(`spatial field: port ${port}: ${err.message}`))
      sock.on('message', (buf) => {
        const { address, args } = decode(buf)
        if (address === '/field') server.ws.send({ type: 'custom', event: 'studio:field', data: args })
        else if (address === '/meter') server.ws.send({ type: 'custom', event: 'studio:meter', data: args })
      })
      sock.bind(port, '127.0.0.1')
      // SuperDirt only measures the field (it is most of its idle CPU) while told a page is open
      const dirtPort = Number(process.env.DIRT_PORT ?? 57120)
      const wantField = setInterval(() => {
        if (server.ws.clients.size) sock.send(message('/dstudio/field/on'), dirtPort, '127.0.0.1')
      }, 1000)
      wantField.unref()
      server.httpServer?.on('close', () => {
        clearInterval(wantField)
        sock.close()
      })

      // the project's git branch, for the footer: a page GETs it when it opens, and is told when it changes. A checkout
      // is not a file change Vite sees, so it is looked at every 2 s, and only while a page is open.
      /** @type {import('./branch.mjs').Branch | null} */
      let branch = null
      const refreshBranch = async () => {
        const next = await readBranch(projectDir)
        if (sameBranch(next, branch)) return
        branch = next
        server.ws.send({ type: 'custom', event: 'studio:branch', data: next })
      }
      const branchTimer = setInterval(() => server.ws.clients.size && refreshBranch(), 2000)
      branchTimer.unref()
      server.httpServer?.on('close', () => clearInterval(branchTimer))
      server.middlewares.use('/__branch', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405
          return res.end()
        }
        await refreshBranch()
        res.setHeader('content-type', 'application/json')
        res.end(JSON.stringify(branch))
      })

      // The transport: the page POSTs a command, `play` GETs what is waiting (every 150 ms). Both carry a custom
      // header, which a browser only sends cross-origin after a preflight this server does not approve, and a
      // request from a page on another origin (another localhost port included, which Vite's own CORS lets through) is refused.
      server.middlewares.use('/__control', (req, res) => {
        const origin = req.headers.origin
        const ownOrigin = !origin || (URL.canParse(origin) && new URL(origin).host === req.headers.host)
        if (!req.headers[CONTROL_HEADER] || !ownOrigin) {
          res.statusCode = 403
          return res.end(`needs the ${CONTROL_HEADER} header, from this page\n`)
        }
        if (req.method === 'GET') {
          const fresh = queue
            .filter((c) => Date.now() - c.at < COMMAND_TTL_MS)
            .map(({ command, args }) => ({ command, ...args }))
          queue = []
          res.setHeader('content-type', 'application/json')
          return res.end(JSON.stringify(fresh))
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        let body = ''
        req.on('data', (chunk) => (body += chunk))
        req.on('end', () => {
          let sent
          try {
            sent = JSON.parse(body)
          } catch {
            res.statusCode = 400
            return res.end('expected JSON\n')
          }
          const command = sent?.command
          if (typeof command !== 'string' || !Object.hasOwn(COMMANDS, command)) {
            res.statusCode = 400
            return res.end(`command: one of ${Object.keys(COMMANDS).join(', ')}\n`)
          }
          const takes = COMMANDS[command]
          /** @type {Record<string, unknown>} */
          const args = {}
          for (const [name, field] of Object.entries(takes?.fields ?? {})) {
            if (!field.ok(sent[name])) {
              res.statusCode = 400
              return res.end(`${command}: ${name} must be ${field.hint}\n`)
            }
            args[name] = sent[name]
          }
          if (takes?.check && !takes.check(args)) {
            res.statusCode = 400
            return res.end(`${command}: ${takes.hint}\n`)
          }
          queue = [...queue, { command, args, at: Date.now() }].slice(-QUEUE_MAX)
          res.statusCode = 204
          res.end()
        })
      })

      server.middlewares.use('/__engine', (req, res) => {
        if (req.method !== 'POST') {
          res.setHeader('content-type', 'application/json')
          return res.end(JSON.stringify(last))
        }
        let body = ''
        req.on('data', (chunk) => (body += chunk))
        req.on('end', () => {
          try {
            last = JSON.parse(body)
          } catch {
            res.statusCode = 400
            return res.end('expected JSON\n')
          }
          server.ws.send({ type: 'custom', event: 'studio:engine', data: last })
          res.end()
        })
      })
    },

    transform(code, id) {
      const m = id.match(TRACK_ENTRY)
      if (!m) return
      return (
        code +
        `\nif (import.meta.hot) import.meta.hot.accept((mod) => mod && globalThis.__studio?.hot(${JSON.stringify(m[1])}, mod))\n`
      )
    },
  }
}
