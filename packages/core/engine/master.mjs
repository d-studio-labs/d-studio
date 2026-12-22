// `d-studio master <file.wav>`: masters an existing wav toward mastering/reference.json
// (built with `d-studio learn-reference`) — the same pass `export --master` runs,
// without re-rendering. The input is never modified.
//
//   --out <file.wav>   where to write (default: <name>.mastered.wav next to the input)
//   --reference <json> reference curve (default: mastering/reference.json)
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { loadReference, masterFile } from './mastering.mjs'
import { PROJECT } from './project.mjs'

const [file, ...rest] = process.argv.slice(2)
const flags = {}
for (let i = 0; i < rest.length; i++) {
  if (rest[i].startsWith('--')) flags[rest[i].slice(2)] = rest[++i]
}
if (!file) {
  console.log('usage: d-studio master <file.wav> [--out <file.wav>] [--reference mastering/reference.json]')
  process.exit(1)
}
if (spawnSync('ffmpeg', ['-version']).status !== 0) {
  console.error('✗ ffmpeg not found (brew install ffmpeg)')
  process.exit(1)
}

const src = resolve(file)
const out = resolve(flags.out ?? src.replace(/\.wav$/, '.mastered.wav'))
if (out === src) {
  console.error('✗ output would overwrite the input — pass a different --out')
  process.exit(1)
}
const refPath = resolve(fileURLToPath(new URL(flags.reference ?? 'mastering/reference.json', PROJECT)))
let reference
try {
  reference = loadReference(refPath)
} catch {
  console.error(`✗ no reference curve at ${refPath} — run \`d-studio learn-reference <file.wav>\` first`)
  process.exit(1)
}

const result = masterFile(src, out, reference)
if (!result.ok) {
  console.error(`✗ ${result.error}`)
  process.exit(1)
}
console.log(`✓ ${out}  (${reference.lufs} LUFS)`)
for (const { name, delta } of result.corrections) {
  console.log(`  ${name.padEnd(10)} ${delta >= 0 ? '+' : ''}${delta.toFixed(1)} dB`)
}
