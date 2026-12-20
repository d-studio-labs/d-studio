// Compare WAVs: loudness, tonal balance and stereo width, side by side.
//   node scripts/compare.mjs exports/a.wav ableton/b.wav …
// Bands are relative to each file's own RMS (tonal balance, loudness-independent), so
// a quiet bounce and a loud one compare fairly. Width is side RMS minus mid RMS in dB:
// −∞ is mono, 0 is as much side as mid, positive is wider than that.
import { spawnSync } from 'node:child_process'
import { basename } from 'node:path'
import { analyzeBands, measureLoudness } from '../../../packages/core/engine/mastering.mjs'

const rms = (file, af) => {
  const r = spawnSync(
    'ffmpeg',
    ['-hide_banner', '-nostats', '-i', file, '-af', `${af},astats=metadata=0`, '-f', 'null', '-'],
    { encoding: 'utf8' },
  )
  const v = [...r.stderr.matchAll(/RMS level dB:\s*(-?[\d.]+|-inf)/g)].at(-1)?.[1]
  return v === '-inf' || v === undefined ? -Infinity : Number(v)
}
const width = (f) => rms(f, 'pan=mono|c0=0.5*c0-0.5*c1') - rms(f, 'pan=mono|c0=0.5*c0+0.5*c1')

const files = process.argv.slice(2)
if (!files.length) {
  console.error('usage: node scripts/compare.mjs a.wav b.wav …')
  process.exit(2)
}
const rows = files.map((f) => {
  const { bands } = analyzeBands(f)
  const m = measureLoudness(f, { lufs: -14, tp: -1 })
  return { name: basename(f), lufs: Number(m.input_i), tp: Number(m.input_tp), width: width(f), bands }
})
const names = rows[0].bands.map((b) => b.name)
const pad = (s, n) => String(s).padEnd(n)
console.log(pad('file', 28) + pad('LUFS', 8) + pad('TP', 8) + pad('width', 8) + names.map((n) => pad(n, 9)).join(''))
for (const r of rows) {
  console.log(
    pad(r.name.slice(0, 27), 28) +
      pad(r.lufs.toFixed(1), 8) +
      pad(r.tp.toFixed(1), 8) +
      pad(r.width.toFixed(1), 8) +
      r.bands.map((b) => pad(b.relative.toFixed(1), 9)).join(''),
  )
}
if (rows.length > 1) {
  console.log('\nband difference vs first file (dB; + = brighter/louder than ' + rows[0].name + ')')
  for (const r of rows.slice(1)) {
    console.log(
      pad(r.name.slice(0, 27), 28) +
        pad('', 24) +
        r.bands.map((b, i) => pad((b.relative - rows[0].bands[i].relative).toFixed(1), 9)).join(''),
    )
  }
}
