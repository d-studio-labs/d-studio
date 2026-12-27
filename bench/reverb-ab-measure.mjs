// Reads the wavs reverb-ab.scd wrote and prints, per variant: the measured decay, how much the tail
// rings at fixed frequencies (metallic), its stereo behaviour, and what the render cost; then writes
// level-matched listening files (dry + wet, same wet loudness for every variant).
// Run from the out dir: node <repo>/bench/reverb-ab-measure.mjs
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const NFFT = 16384
const TAIL = [0.15, 1.5] // s: where the tail is read, after the early reflections
const BAND = [200, 8000] // Hz

const readWav = (file) => {
  const b = readFileSync(file)
  let pos = 12
  let fmt
  while (pos < b.length) {
    const id = b.toString('ascii', pos, pos + 4)
    const size = b.readUInt32LE(pos + 4)
    if (id === 'fmt ')
      fmt = { ch: b.readUInt16LE(pos + 10), sr: b.readUInt32LE(pos + 12), bits: b.readUInt16LE(pos + 22) }
    if (id === 'data') {
      const bytes = fmt.bits / 8
      const n = Math.floor(size / (bytes * fmt.ch))
      const chans = Array.from({ length: fmt.ch }, () => new Float64Array(n))
      for (let i = 0; i < n; i++)
        for (let c = 0; c < fmt.ch; c++)
          chans[c][i] = b.readIntLE(pos + 8 + (i * fmt.ch + c) * bytes, bytes) / 2 ** (fmt.bits - 1)
      return { sr: fmt.sr, chans }
    }
    pos += 8 + size + (size % 2)
  }
  throw new Error(`no data chunk in ${file}`)
}

const fft = (re, im) => {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j], re[i]]
      ;[im[i], im[j]] = [im[j], im[i]]
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len
    const wr = Math.cos(ang)
    const wi = Math.sin(ang)
    for (let i = 0; i < n; i += len) {
      let cr = 1
      let ci = 0
      for (let k = 0; k < len / 2; k++) {
        const a = i + k
        const c = a + len / 2
        const tr = re[c] * cr - im[c] * ci
        const ti = re[c] * ci + im[c] * cr
        re[c] = re[a] - tr
        im[c] = im[a] - ti
        re[a] += tr
        im[a] += ti
        const nr = cr * wr - ci * wi
        ci = cr * wi + ci * wr
        cr = nr
      }
    }
  }
}

const mono = ({ chans }) => chans[0].map((v, i) => (v + chans[1][i]) / 2)
const db = (x) => 10 * Math.log10(x)

// decay to -60 dB from the energy decay curve (backward integration), read between -5 and -25 dB
const rt60 = (m, sr) => {
  const e = new Float64Array(m.length)
  let sum = 0
  for (let i = m.length - 1; i >= 0; i--) e[i] = sum += m[i] * m[i]
  let t5 = -1
  for (let i = 0; i < e.length; i++) {
    const d = db(e[i] / e[0])
    if (t5 < 0 && d <= -5) t5 = i
    if (d <= -25) return t5 < 0 ? null : (3 * (i - t5)) / sr
  }
  return null
}

// How much a tail rings at fixed frequencies. Windows across the tail, each scaled to its own energy (so the
// decay doesn't count), averaged; then the spread of that spectrum around its own 1/3-octave average, in dB.
// A diffuse tail has no fixed peaks; ringing shows as a larger spread and a higher highest peak.
const ringing = (m, sr) => {
  const seg = m.subarray(Math.round(TAIL[0] * sr), Math.round(TAIL[1] * sr))
  const half = NFFT / 2
  const kLo = Math.ceil((BAND[0] * NFFT) / sr)
  const kHi = Math.floor((BAND[1] * NFFT) / sr)
  const avg = new Float64Array(half)
  let windows = 0
  for (let s = 0; s + NFFT <= seg.length; s += half) {
    const re = new Float64Array(NFFT)
    const im = new Float64Array(NFFT)
    for (let i = 0; i < NFFT; i++) re[i] = seg[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (NFFT - 1)))
    fft(re, im)
    const p = new Float64Array(half)
    let total = 0
    for (let k = 0; k < half; k++) total += p[k] = re[k] * re[k] + im[k] * im[k]
    if (total <= 0) continue
    for (let k = 0; k < half; k++) avg[k] += p[k] / total
    windows++
  }
  if (!windows) return { windows: 0 }
  const d = Array.from(avg, (v) => db(v / windows + 1e-30))
  const prefix = new Float64Array(half + 1)
  for (let k = 0; k < half; k++) prefix[k + 1] = prefix[k] + d[k]
  const dev = []
  for (let k = kLo; k <= kHi; k++) {
    const lo = Math.max(1, Math.floor(k / 2 ** (1 / 6)))
    const hi = Math.min(half - 1, Math.ceil(k * 2 ** (1 / 6)))
    dev.push(d[k] - (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1))
  }
  const mean = dev.reduce((a, b) => a + b, 0) / dev.length
  return { windows, std: Math.sqrt(dev.reduce((a, b) => a + (b - mean) ** 2, 0) / dev.length), peak: Math.max(...dev) }
}

// energy between two times, per channel; and the correlation of the channels there
const stereo = ({ sr, chans: [l, r] }, t0, t1) => {
  let ll = 0
  let rr = 0
  let lr = 0
  for (let i = Math.round(t0 * sr); i < Math.min(Math.round(t1 * sr), l.length); i++) {
    ll += l[i] * l[i]
    rr += r[i] * r[i]
    lr += l[i] * r[i]
  }
  return { balance: db(ll / rr), corr: lr / Math.sqrt(ll * rr) }
}

// the ideal diffuse tail for comparison: noise decaying 60 dB in `t60` seconds
const noiseRef = (t60, sr) => {
  let s = 12345
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) + 1) / 4294967297
  const m = new Float64Array(sr * 3)
  for (let i = 0; i < m.length; i++) {
    const g = Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd())
    m[i] = g * 10 ** ((-3 * i) / sr / t60)
  }
  return ringing(m, sr)
}

const names = ['stock_s60', 'stock_s80', 'stock_s95', 'nh_rt08', 'nh_rt15', 'nh_rt30', 'nh_rt60']
const times = existsSync('render-times.txt')
  ? Object.fromEntries(
      readFileSync('render-times.txt', 'utf8')
        .trim()
        .split('\n')
        .map((l) => l.split(' '))
        .map(([n, s]) => [n, s]),
    )
  : {}
const f = (x, d = 1) => (x == null ? '  n/a' : x.toFixed(d).padStart(5 + d - 1))
const rows = names.map((n) => {
  const c = readWav(`${n}.ir_c.wav`)
  const l = readWav(`${n}.ir_l.wav`)
  const m = mono(c)
  const ring = ringing(m, c.sr)
  const early = stereo(l, 0, 0.3)
  const tailL = stereo(l, TAIL[0], TAIL[1])
  const tailC = stereo(c, TAIL[0], TAIL[1])
  return { n, rt: rt60(m, c.sr), ring, early, tailL, tailC, secs: times[`${n}.ir_c`] }
})
console.log(
  'variant     RT60 s | ringing σ dB  peak dB (windows) | left click: early L/R dB  tail L/R dB  tail corr | centre click: tail corr | render s (14.5 s)',
)
for (const r of rows)
  console.log(
    `${r.n.padEnd(10)} ${f(r.rt, 2)} | ${f(r.ring.std)}  ${f(r.ring.peak)} (${r.ring.windows}) | ${f(r.early.balance)}  ${f(r.tailL.balance)}  ${f(r.tailL.corr, 2)} | ${f(r.tailC.corr, 2)} | ${r.secs ?? 'n/a'}`,
  )
const ref = noiseRef(1.5, 48000)
console.log(
  `diffuse-noise reference (decay 1.5 s): ringing σ ${f(ref.std)} dB, peak ${f(ref.peak)} dB (${ref.windows} windows)`,
)

// listening files: dry + wet, with every variant's wet at the same loudness (the first 1 s of its centre click,
// matched to stock_s80), and the stock wet 10 dB under the dry
const rmsOf = (file, af) => {
  const r = execFileSync(
    'sh',
    ['-c', `ffmpeg -nostats -v info -i "${file}" -af "${af},astats=metadata=0" -f null - 2>&1`],
    { encoding: 'utf8' },
  )
  const m = [...r.matchAll(/RMS level dB:\s*(-?[\d.]+|-inf)/g)]
  return parseFloat(m[m.length - 1][1])
}
const early = (n) => rmsOf(`${n}.ir_c.wav`, 'atrim=0:1')
const dryRms = rmsOf('dry.mix.wav', 'anull')
const wetRef = rmsOf('stock_s80.mix.wav', 'anull')
for (const n of names) {
  const g = dryRms - 10 - wetRef + (early('stock_s80') - early(n))
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    'dry.mix.wav',
    '-i',
    `${n}.mix.wav`,
    '-filter_complex',
    `[1:a]volume=${g.toFixed(2)}dB[w];[0:a][w]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.9[o]`,
    '-map',
    '[o]',
    '-c:a',
    'pcm_s24le',
    `listen_${n}.wav`,
  ])
}
console.log('wrote listen_<variant>.wav (dry + wet, the same wet loudness for every variant)')
