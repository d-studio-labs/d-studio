// Level-matches the wavs pad-splay.scd wrote (to the base render's RMS) and prints width metrics.
// Run from the out dir: node <repo>/bench/pad-splay-measure.mjs
import { execFileSync, spawnSync } from 'node:child_process'
import { analyzeBands } from '../packages/core/engine/mastering.mjs'
const names = ['base', 'tanh15', 'tanh3', 'tanh6', 'shelf4', 'tanh3shelf4']
const ff = (args) => {
  const r = spawnSync('ffmpeg', ['-nostats', '-v', 'info', ...args, '-f', 'null', '-'], { encoding: 'utf8' })
  return (r.stdout || '') + (r.stderr || '')
}
const rms = (f, flt = 'anull') => {
  const o = ff(['-i', f, '-af', `${flt},astats=metadata=0`])
  const m = [...o.matchAll(/RMS level dB:\s*(-?[\d.inf]+)/g)]
  return parseFloat(m[m.length - 1][1])
}
const MID = 'pan=mono|c0=0.5*c0+0.5*c1',
  SIDE = 'pan=mono|c0=0.5*c0-0.5*c1'
const base = rms('base.wav')
const peak = (f) => {
  const o = ff(['-i', f, '-af', 'astats=metadata=0'])
  const m = [...o.matchAll(/Peak level dB:\s*(-?[\d.inf]+)/g)]
  return parseFloat(m[m.length - 1][1])
}
// level-match to the base render, then one common gain so the loudest file peaks at -3 dBFS (no clipping)
const match = Object.fromEntries(names.map((n) => [n, base - rms(`${n}.wav`)]))
const common = -3 - Math.max(...names.map((n) => peak(`${n}.wav`) + match[n]))
const rows = []
for (const n of names) {
  const g = match[n] + common
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    `${n}.wav`,
    '-af',
    `volume=${g.toFixed(3)}dB`,
    '-c:a',
    'pcm_s24le',
    `m_${n}.wav`,
  ])
  const f = `m_${n}.wav`
  if (peak(`${n}.wav`) >= -0.1) console.warn(`${n}: raw render is clipped`)
  const side = (hz) => {
    const flt = hz ? `highpass=f=${hz},` : ''
    return +(rms(f, flt + SIDE) - rms(f, flt + MID)).toFixed(1)
  }
  const mono = rms(f, MID) // mid = the mono fold-down (0.5L+0.5R)
  const b = await analyzeBands(f)
  const rel = Object.fromEntries(b.bands.map((x) => [x.name, +x.relative.toFixed(1)]))
  rows.push({
    variant: n,
    gainApplied: +g.toFixed(1),
    rms: +rms(f).toFixed(2),
    sideMinusMid: side(0),
    side3k: side(3000),
    side8k: side(8000),
    hiShare3k: +(rms(f, 'highpass=f=3000') - rms(f)).toFixed(1),
    foldLossDb: +(mono - rms(f)).toFixed(1),
    ...rel,
  })
}
console.table(rows)
