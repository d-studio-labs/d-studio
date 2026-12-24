// ── Dev-server side of the display: relays `npm run play`'s clock to the page
// (POST /__engine from headless.mjs, GET for a page that opens mid-song), the page's transport commands to
// `play` (POST /__control from the page, GET from headless.mjs), and hot-swaps every index.js

import { readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import dgram from 'node:dgram'
import { decode } from './osc.mjs'

const TRACK_ENTRY = /\/tracks\/([^/]+)\/index\.js$/
const VIRTUAL_TRACKS = 'virtual:d-studio-tracks'
const RESOLVED_VIRTUAL_TRACKS = '\0' + VIRTUAL_TRACKS

// the furthest bar a seek may name: no song is this long, and it keeps a stray number out of the scheduler
const MAX_BAR = 100000
// what the page may ask `play` to do: each command, and the one field it carries (null: none) with its check
const COMMANDS = {
  play: null,
  pause: null,
  seek: { field: 'bar', ok: (v) => typeof v === 'number' && v >= 0 && v <= MAX_BAR, hint: `a bar, 0 to ${MAX_BAR}` },
  loop: { field: 'on', ok: (v) => typeof v === 'boolean', hint: 'true or false' },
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
      server.httpServer?.on('close', () => sock.close())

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
          const takes = COMMANDS[/** @type {keyof typeof COMMANDS} */ (command)]
          if (takes && !takes.ok(sent[takes.field])) {
            res.statusCode = 400
            return res.end(`${command}: ${takes.field} must be ${takes.hint}\n`)
          }
          const args = takes ? { [takes.field]: sent[takes.field] } : {}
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
