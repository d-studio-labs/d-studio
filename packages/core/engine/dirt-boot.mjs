// `d-studio dirt`: runs startup.scd under sclang, shows its boot as a checklist,
// then a live status line with keys: r restart · l raw sclang log · q quit.
//
// startup.scd prints `@@d-studio <stage> [detail]` when a stage finishes and
// `@@d-studio stats <cpu%> <synths> <peak dB> <LUFS>` twice a second once ready.
// Besides those, only the module banners (MASTER: …), WARNING/ERROR and the READY
// line are shown. Everything sclang prints goes to .d-studio/dirt.log.
// DIRT_VERBOSE=1 starts with sclang's output passed through untouched (key l toggles).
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
const BARS = ' ▁▂▃▄▅▆▇█'

const tty = process.stdout.isTTY && !process.env.NO_COLOR && process.env.CI == null
const paint = (code, s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s)
const dim = (s) => paint(2, s)
const green = (s) => paint(32, s)
const yellow = (s) => paint(33, s)
const red = (s) => paint(31, s)
const bold = (s) => paint(1, s)

const secs = (ms) => `${(ms / 1000).toFixed(1)}s`
const CLEAR_LINE = '\r\x1b[2K'

/** A peak in dB as a 8-cell bar (−60…0), red near clipping. */
const meterBar = (db) => {
  const cells = 8
  const filled = Math.max(0, Math.min(cells, ((db + 60) / 60) * cells))
  const bar = Array.from({ length: cells }, (_, i) => BARS[Math.round(Math.max(0, Math.min(1, filled - i)) * 8)]).join(
    '',
  )
  return (db > -1 ? red : db > -6 ? yellow : green)(bar)
}

/**
 * @param {string} sclang path to the sclang binary
 * @param {string} script path to startup.scd
 */
export function bootDirt(sclang, script) {
  const logPath = '.d-studio/dirt.log'
  mkdirSync('.d-studio', { recursive: true })
  const log = createWriteStream(logPath)

  let raw = !!process.env.DIRT_VERBOSE // sclang's own output, untouched
  let child
  let quitting = false
  let restarting = false

  // per-run state
  let t0, stageStart, done, modules, ready, errorLines, frame, drawn, timer, tail, stats, info

  const stop = (sig) => {
    // own process group: one signal takes sclang and the scsynth it spawned
    try {
      process.kill(-child.pid, sig)
    } catch {}
  }
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.on(sig, () => {
      quitting = true
      stop('SIGTERM')
    })
  }
  process.on('exit', () => {
    if (child) stop('SIGKILL')
    if (process.stdin.isTTY && process.stdin.isRaw) process.stdin.setRawMode(false)
  })

  const current = () => STAGES.find(([id]) => !done.has(id))?.[0]

  // ── drawing: a block (checklist) while booting, one status line when ready ──
  const statusLine = () => {
    const keys = dim('[r]estart [l]og [q]uit')
    if (!stats) return `${green('●')} ${bold('READY')} ${dim(info)}  ${keys}`
    const { cpu, synths, peak, lufs } = stats
    return [
      `${green('●')} ${bold('READY')} ${dim(info)}`,
      `${meterBar(peak)} ${peak <= -60 ? '  −∞' : peak.toFixed(1).padStart(5)} dB ${dim(`${lufs <= -60 ? '−∞' : lufs.toFixed(1)} LUFS`)}`,
      dim(`CPU ${Math.round(cpu)}% · ${synths} synths`),
      keys,
    ].join(dim(' · '))
  }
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
    lines.push(dim('[r]estart [l]og [q]uit'))
    return lines
  }
  const erase = () => {
    if (!tty) return
    process.stdout.write(ready ? CLEAR_LINE : drawn ? `\x1b[${drawn}F\x1b[J` : '')
    drawn = 0
  }
  const draw = () => {
    if (!tty || raw) return
    erase()
    if (ready) return process.stdout.write(statusLine())
    const lines = render()
    process.stdout.write(lines.join('\n') + '\n')
    drawn = lines.length
  }
  // a permanent line above the checklist / status line
  const say = (line) => {
    erase()
    console.log(line)
    draw()
  }

  // ── sclang output ──
  const onLine = (line) => {
    // stats are a heartbeat: not worth a log line or a repaint of the checklist
    if (line.startsWith('@@d-studio stats ')) {
      const [cpu, synths, peak, lufs] = line.slice(17).split(' ').map(Number)
      stats = { cpu, synths, peak, lufs }
      return draw()
    }
    log.write(line + '\n')
    tail.push(line)
    if (tail.length > 30) tail.shift()
    if (raw) return say(line)

    if (line.startsWith('@@d-studio ')) {
      const [, id, ...rest] = line.split(' ')
      const now = Date.now()
      done.set(id, { detail: rest.join(' '), ms: now - stageStart })
      stageStart = now
      if (!tty) console.log(`✔ ${STAGES.find(([s]) => s === id)?.[1] ?? id} ${rest.join(' ')}`.trimEnd())
      return draw()
    }
    if (line.startsWith('SUPERDIRT READY')) {
      done.set('modules', { detail: '', ms: Date.now() - stageStart })
      info = line.replace('SUPERDIRT READY · ', '')
      clearInterval(timer)
      erase()
      ready = true
      console.log(
        `${green('●')} ${bold('SUPERDIRT READY')}  ${info}  ${dim(`${secs(Date.now() - t0)} · log: ${logPath}`)}`,
      )
      info = info.replace(/ Hz.*/, ' Hz').replace(/^port /, ':')
      return draw()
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
    // the periodic "master peak …" line: the status line shows it live
    if (/^master {2}peak /.test(line) && tty) return
    // after READY, anything else is runtime chatter worth keeping on screen
    if (ready && line.trim()) say(dim(line))
  }

  const pump = (stream) => {
    let buf = ''
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      buf += chunk
      const parts = buf.split('\n')
      buf = parts.pop()
      parts.forEach(onLine)
    })
    stream.on('end', () => buf && onLine(buf))
  }

  // ── run / restart ──
  const start = () => {
    t0 = stageStart = Date.now()
    done = new Map()
    modules = []
    ready = false
    errorLines = 0
    frame = 0
    drawn = 0
    tail = []
    stats = null
    info = ''
    child = spawn(sclang, [script], { stdio: ['pipe', 'pipe', 'pipe'], detached: true })
    const mine = child
    pump(child.stdout)
    pump(child.stderr)
    if (tty) {
      timer = setInterval(() => {
        frame++
        draw()
      }, 80)
    }
    draw()

    child.on('exit', (code, signal) => {
      clearInterval(timer)
      if (mine !== child) return
      if (restarting) {
        restarting = false
        return start()
      }
      erase()
      if (!ready && !raw && !quitting && signal == null && code) {
        console.error(tail.join('\n'))
        console.error(`${red('✗')} sclang exited with code ${code} before SuperDirt was ready — full log: ${logPath}`)
      } else if (ready && !quitting) {
        console.error(`${red('✗')} sclang exited (${signal ?? `code ${code}`}) — full log: ${logPath}`)
      }
      log.end(() => process.exit(code ?? 0))
    })
  }

  const restart = () => {
    if (restarting || quitting) return
    restarting = true
    erase()
    console.log(dim('↻ restarting…'))
    stop('SIGTERM')
  }

  if (process.stdin.isTTY && tty) {
    process.stdin.setRawMode(true)
    process.stdin.setEncoding('utf8')
    process.stdin.resume()
    process.stdin.on('data', (key) => {
      if (key === 'q' || key === '\x03') {
        quitting = true
        stop('SIGTERM')
      } else if (key === 'r') restart()
      else if (key === 'l') {
        raw = !raw
        erase()
        console.log(dim(raw ? '── raw sclang log on (l to hide) ──' : '── raw sclang log off ──'))
        draw()
      }
    })
  }

  start()
}
