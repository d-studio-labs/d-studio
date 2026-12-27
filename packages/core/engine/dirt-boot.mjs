// `d-studio dirt`: runs startup.scd under sclang and shows its boot as a checklist.
//
// startup.scd prints `@@d-studio <stage> [detail]` when a stage finishes; only
// those lines, the module banners (MASTER: …), WARNING/ERROR and the READY line
// are shown. Everything sclang prints goes to .d-studio/dirt.log.
// DIRT_VERBOSE=1 (or a non-TTY with it) passes sclang's output through untouched.
import { spawn } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'

const STAGES = [
  ['classlib', 'class library'],
  ['server', 'audio server'],
  ['synths', 'synthdefs'],
  ['samples', 'samples'],
  ['modules', 'modules'],
]
const MODULE_LINE = /^(MASTER|SPACE|SPRING|DRIVE|KEYS|RECORD):/
const FRAMES = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'

const tty = process.stdout.isTTY && !process.env.NO_COLOR && process.env.CI == null
const paint = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s)
const dim = (s) => paint(2, s)
const green = (s) => paint(32, s)
const yellow = (s) => paint(33, s)
const red = (s) => paint(31, s)
const bold = (s) => paint(1, s)

const secs = (ms) => `${(ms / 1000).toFixed(1)}s`

/**
 * @param {string} sclang path to the sclang binary
 * @param {string} script path to startup.scd
 * @returns {import('node:child_process').ChildProcess}
 */
export function bootDirt(sclang, script) {
  const verbose = !!process.env.DIRT_VERBOSE
  const logPath = '.d-studio/dirt.log'
  mkdirSync('.d-studio', { recursive: true })
  const log = createWriteStream(logPath)

  // own process group so one signal takes sclang and the scsynth it spawned
  const child = spawn(sclang, [script], { stdio: ['pipe', 'pipe', 'pipe'], detached: true })
  const stop = (sig) => {
    try {
      process.kill(-child.pid, sig)
    } catch {}
  }
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => stop('SIGTERM'))
  process.on('exit', () => stop('SIGKILL'))

  const t0 = Date.now()
  const done = new Map() // stage → { detail, ms }
  const modules = []
  let stageStart = t0
  let ready = false
  let errorLines = 0
  let frame = 0
  let drawn = 0
  let timer

  const current = () => STAGES.find(([id]) => !done.has(id))?.[0]

  const render = () => {
    const lines = [bold('d-studio dirt')]
    for (const [id, label] of STAGES) {
      if (done.has(id)) {
        const { detail, ms } = done.get(id)
        const shown = id === 'modules' ? modules.join(' · ') : detail
        lines.push(`${green('✔')} ${label.padEnd(14)} ${dim(`${shown}${shown ? ' · ' : ''}${secs(ms)}`)}`)
      } else if (id === current()) {
        const extra = id === 'modules' && modules.length ? ` ${dim(modules.join(' · '))}` : ''
        lines.push(`${yellow(FRAMES[frame % FRAMES.length])} ${label}${extra}`)
      } else lines.push(dim(`· ${label}`))
    }
    return lines
  }
  const draw = () => {
    if (!tty || verbose || ready) return
    if (drawn) process.stdout.write(`\x1b[${drawn}F\x1b[J`)
    const lines = render()
    process.stdout.write(lines.join('\n') + '\n')
    drawn = lines.length
  }
  // print a permanent line above the checklist
  const say = (line) => {
    if (tty && drawn) process.stdout.write(`\x1b[${drawn}F\x1b[J`)
    drawn = 0
    console.log(line)
    draw()
  }
  const finish = (summary) => {
    clearInterval(timer)
    if (tty && drawn) process.stdout.write(`\x1b[${drawn}F\x1b[J`)
    drawn = 0
    console.log(summary)
  }

  if (tty && !verbose) {
    timer = setInterval(() => {
      frame++
      draw()
    }, 80)
    draw()
  }

  const tail = []
  const onLine = (line) => {
    log.write(line + '\n')
    tail.push(line)
    if (tail.length > 30) tail.shift()
    if (verbose) return console.log(line)

    if (line.startsWith('@@d-studio ')) {
      const [, id, ...rest] = line.split(' ')
      const now = Date.now()
      done.set(id, { detail: rest.join(' '), ms: now - stageStart })
      stageStart = now
      if (!tty) console.log(`✔ ${STAGES.find(([s]) => s === id)?.[1] ?? id} ${rest.join(' ')}`.trimEnd())
      return draw()
    }
    if (line.startsWith('SUPERDIRT READY')) {
      ready = true
      done.set('modules', { detail: '', ms: Date.now() - stageStart })
      const info = line.replace('SUPERDIRT READY · ', '')
      return finish(
        `${green('●')} ${bold('SUPERDIRT READY')}  ${info}  ${dim(`${secs(Date.now() - t0)} · log: ${logPath}`)}`,
      )
    }
    const mod = MODULE_LINE.exec(line)
    if (mod && !ready) {
      modules.push(mod[1].toLowerCase())
      if (!tty) console.log(line)
      return draw()
    }
    if (/^ERROR\b/.test(line)) errorLines = 1
    else if (errorLines && line.trim() === '') errorLines = 0
    if (errorLines) return say(red(line))
    if (/^(WARNING|FAILURE)\b/.test(line)) return say(yellow(line))
    // after READY, anything else is runtime chatter worth keeping on screen
    if (ready && line.trim()) say(dim(line))
  }

  const pump = (stream) => {
    let buf = ''
    stream.on('data', (chunk) => {
      buf += chunk
      const parts = buf.split('\n')
      buf = parts.pop()
      parts.forEach(onLine)
    })
    stream.on('end', () => buf && onLine(buf))
  }
  child.stdout.setEncoding('utf8')
  child.stderr.setEncoding('utf8')
  pump(child.stdout)
  pump(child.stderr)

  child.on('exit', (code, signal) => {
    clearInterval(timer)
    log.end()
    if (!ready && !verbose && signal == null && code) {
      if (tty && drawn) process.stdout.write(`\x1b[${drawn}F\x1b[J`)
      console.error(tail.join('\n'))
      console.error(`${red('✗')} sclang exited with code ${code} before SuperDirt was ready — full log: ${logPath}`)
    }
    process.exit(code ?? 0)
  })
  return child
}
