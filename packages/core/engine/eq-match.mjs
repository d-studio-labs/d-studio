// `d-studio eq-match <file.wav>`: measures a mix against the reference curve (see
// `learn-reference`) and writes the master console's settings that close part of the gap,
// as a preset the track plays with `preset()` from `@d-studio-labs/core/master`.
//
//   --reference mastering/reference.json   the curve to match (default)
//   --out mastering/eq-<file>.json         where to save the preset
//   --slots 6,7,8                          console slots to use: bells (eq-bands.json); the
//                                          default three are the ones the older names don't use
//   --amount 0.5                           the share of each gap to correct (default half)
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, resolve } from 'node:path'
import { analyzeBands, correctionFor, loadReference } from './mastering.mjs'
import { PROJECT } from './project.mjs'

const [file, ...rest] = process.argv.slice(2)
const flags = {}
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = rest[++i]
}
if (!file) {
  console.log(
    'usage: d-studio eq-match <file.wav> [--reference mastering/reference.json] [--out <preset.json>] [--slots 6,7,8] [--amount 0.5]',
  )
  process.exit(1)
}
if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('✗ ffmpeg not found (brew install ffmpeg)')
  process.exit(1)
}

const inProject = (path) => resolve(fileURLToPath(new URL(path, PROJECT)))
const slotCount = JSON.parse(readFileSync(new URL('../superdirt/eq-bands.json', import.meta.url), 'utf8')).slots.length
const slots = (flags.slots ?? '6,7,8').split(',').map(Number)
const amount = Number(flags.amount ?? 0.5)
const bad = slots.find((s) => !Number.isInteger(s) || s < 1 || s > slotCount)
if (bad !== undefined) {
  console.error(`✗ slot ${bad}: the console has slots 1–${slotCount}`)
  process.exit(1)
}

const src = resolve(file)
const refPath = inProject(flags.reference ?? 'mastering/reference.json')
let reference
try {
  reference = loadReference(refPath)
} catch {
  console.error(`✗ no reference curve at ${refPath} — run \`d-studio learn-reference <file.wav>\` first`)
  process.exit(1)
}

// the biggest gaps first, one bell per slot, each at its band's centre and width
const corrections = correctionFor(analyzeBands(src), reference)
  .map((c) => ({ ...c, gain: Math.round(c.delta * amount * 10) / 10 }))
  .filter((c) => Math.abs(c.gain) >= 0.3)
  .sort((a, b) => Math.abs(b.gain) - Math.abs(a.gain))
  .slice(0, slots.length)

const controls = {}
corrections.forEach(({ lo, hi, gain }, i) => {
  const b = `b${slots[i]}`
  const centre = Math.round(Math.sqrt(lo * hi))
  Object.assign(controls, {
    [`${b}_type`]: 'bell',
    [`${b}_freq`]: centre,
    [`${b}_gain`]: gain,
    [`${b}_q`]: Math.round((centre / (hi - lo)) * 100) / 100,
  })
  console.log(`  ${b}  ${String(centre).padStart(5)} Hz  ${gain >= 0 ? '+' : ''}${gain} dB`)
})
if (!corrections.length) console.log('  already within 0.3 dB of the reference: nothing to correct')

const outPath = inProject(flags.out ?? `mastering/eq-${basename(src, extname(src))}.json`)
mkdirSync(resolve(outPath, '..'), { recursive: true })
writeFileSync(outPath, JSON.stringify(controls, null, 2) + '\n')
console.log(`✓ ${outPath}`)
