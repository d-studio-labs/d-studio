// Headless engine: Node schedules, SuperDirt plays. `npm run play [-- fog]`
// With no track named: tracks/.default if the project has one, else
// whichever track folder sorts first alphabetically.
// Saves hot-swap the pattern; events go out LATENCY ahead (DIRT_LATENCY=0.3 to override).
// `--from 96 --to 128` loops just those bars (from inclusive, to exclusive); the display's loop button turns a
// loop on and off while it plays.
// `--paused` boots without playing: the display's play button starts it, its pause button holds it,
// a click on the bar ruler or its rewind button moves to a bar.
// MIDI keys play through the part a track wraps in midi(), knobs feed cc() (lib/midi.js).
import { Cyclist, stack, silence, setTime } from '@strudel/core'
import { miniAllStrings } from '@strudel/mini'
import { performance } from 'node:perf_hooks'
import { readdir, readFile } from 'node:fs/promises'
import { watch } from 'node:fs'
import { message, bundle, udp } from './osc.mjs'
import { toDirt } from './dirt.mjs'
import { listen } from './midi.mjs'
import { KNOBS, controller } from '../lib/midi.js'
import { mmss, songBar, songTime } from './time.js'
import { loadTrack } from './track.mjs'
import { PROJECT } from './project.mjs'
import { liveLine, fit, dim, red, yellow, green, bold, interactive } from './tui.mjs'

miniAllStrings()

const LATENCY = Number(process.env.DIRT_LATENCY ?? 0.4)
const ROOT = new URL('../', import.meta.url)
const TRACKS = new URL('tracks/', PROJECT)

const args = process.argv.slice(2)
const flags = {}
const positional = []
// flags that stand alone; every other --flag takes the next argument as its value
const SWITCHES = new Set(['paused'])
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) {
    const name = args[i].slice(2)
    flags[name] = SWITCHES.has(name) ? true : args[++i]
  } else positional.push(args[i])
}

// the bars --from/--to ask to loop, or null
const cliLoop = flags.from != null || flags.to != null ? { from: Number(flags.from ?? 0), to: Number(flags.to) } : null
if (cliLoop && !(cliLoop.to > cliLoop.from)) {
  console.error(`✗ --from ${cliLoop.from} --to ${flags.to ?? '?'}: need a "to" bar after "from"`)
  process.exit(1)
}
// the bars playing round and round now (the scheduler counts from 0 while the song plays them), or null: the song
// plays on. It starts as --from/--to says and the display's loop button changes it: on goes back to that range, or
// with none to the whole song, which needs the track's BARS
let loop = cliLoop
// the loop is the whole song, so a save that changes the track's BARS changes it too
let wholeSong = false
// the bars dragged out on the display's ruler, until they are cleared: they are what the loop button turns on, ahead
// of --from/--to and of the whole song. Lost when `play` stops: nothing is written to the track
let region = null

// with no track named on the command line: tracks/.default (one line, the
// track's folder name), if a project sets one, else whichever sorts first
const trackName =
  positional[0] ??
  (await readFile(new URL('.default', TRACKS), 'utf8')
    .then((s) => s.trim())
    .catch(() => null)) ??
  (await readdir(TRACKS, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()[0]

const dirt = udp('127.0.0.1', Number(process.env.DIRT_PORT ?? 57120))
const now = () => performance.now() / 1000
const toUnix = (t) => performance.timeOrigin / 1000 + t
const clock = () => new Date().toLocaleTimeString([], { hour12: false })

// ── The display (`npm run dev`): which cycle sounds at which unix time, once a second ──
const STUDIO = process.env.STUDIO_URL ?? 'http://localhost:5173'
const DISPLAY = `${STUDIO}/__engine`
const CONTROL = `${STUDIO}/__control`
// `loop`: the looped bars; `loopable`: the loop button has something to turn on; `muted`: the part only the keys play;
// `held`: while stopped, the scheduler cycle the song stands on (the page holds the playhead there);
// `floor`: the cycle the current stretch of playing started on (the playhead is never behind it: it waits there
// until the first new notes sound, LATENCY after the press). A pause keeps `anchor`, so the playhead follows the
// audio on to `held`, the end of what was already sent, and stops there; a play pressed before it gets there hands
// that anchor over as `tail`, so the playhead keeps following the old audio until the new notes begin
const display = {
  track: trackName,
  bpm: null,
  bars: null,
  loop,
  loopable: false,
  region: null, // the bars dragged on the ruler, until they are cleared
  muted: null,
  playing: false,
  anchor: null,
  held: null,
  floor: null,
  tail: null,
}
const show = () =>
  fetch(DISPLAY, {
    method: 'POST',
    body: JSON.stringify({ ...display, sent: Date.now() / 1000 }),
    signal: AbortSignal.timeout(500),
  }).catch(() => {})
const heartbeat = setInterval(show, 1000)

// ── Loading a version of the track (the same shape the display builds) ──
// ?v=N makes Node re-evaluate index.js and everything it imports (resolve-hook.mjs)
let version = 0
// what lib/midi.js shares: knob values, and the midi() a track evaluation leaves behind
const midiStore = (globalThis.__dstudioMidi ??= { cc: {} })
async function load() {
  const mod = await loadTrack(new URL(`${trackName}/`, TRACKS), `?v=${++version}`)
  // a muted part (midi(p, { muted: true })) isn't played: the keys play it
  const lanes = Object.entries(mod.parts ?? {}).filter(([name, p]) => p && name !== mod.muted)
  const full = lanes.length ? stack(...lanes.map(([, p]) => p)) : silence
  looped(full).queryArc(0, 1) // a track that throws on its first bar is refused here, not by the scheduler
  // a page's instrument (controls.js): the keys play that part while its page is
  // in use, with midi()'s options or its defaults
  const options = { release: 0.3, hold: 30, ...midiStore.next }
  const instruments = Object.fromEntries(
    Object.entries(mod.instruments ?? {}).map(([page, name]) => [page, { ...options, name, pattern: mod.parts[name] }]),
  )
  // the patterns as written: `apply` puts the loop round them, so the loop can change while it plays
  return {
    full,
    keys: midiStore.next,
    instruments,
    bpm: mod.BPM ?? 120,
    bars: mod.BARS ?? null,
    lanes: lanes.map(([name]) => name),
    muted: mod.muted,
  }
}

// ── Per-cycle stats: how early each bundle left (ms); negative = it arrived late ──
let stats = { cycle: 0, cps: 0.5, events: 0, minHeadroom: Infinity }
// the last finished cycle, for the status line; `cycleLog`: print every cycle (key v), not only the late ones
let lastCycle = null
let cycleLog = false
let live = null
const report = () => {
  if (!stats.events) return
  lastCycle = { events: stats.events, headroom: stats.minHeadroom }
  if (live && !cycleLog && stats.minHeadroom >= 0) return
  const flag = stats.minHeadroom < 0 ? '  ← LATE' : ''
  // in a loop, the bar of the song that's playing, not the scheduler's count
  const cycle = loop ? loop.from + (stats.cycle % (loop.to - loop.from)) : stats.cycle
  const time = songTime(cycle, stats.cps, display.bars).padEnd(14)
  console.log(
    `cycle ${String(cycle).padStart(4)}  ${time}  ${String(stats.events).padStart(2)} ev  headroom ≥ ${stats.minHeadroom.toFixed(0)} ms${flag}`,
  )
}

const scheduler = new Cyclist({
  getTime: now,
  latency: LATENCY,
  onTrigger: (hap, _deadline, _duration, cps, targetTime) => {
    const cycle = Math.floor(hap.whole.begin.valueOf())
    if (cycle !== stats.cycle) {
      report()
      stats = { cycle, cps, events: 0, minHeadroom: Infinity }
    }
    stats.events++
    if (!stats.anchored) {
      display.anchor = { cycle: hap.whole.begin.valueOf(), at: toUnix(targetTime), cps }
      stats.anchored = true
    }
    stats.minHeadroom = Math.min(stats.minHeadroom, (targetTime - now()) * 1000)
    dirt.send(bundle(toUnix(targetTime), message('/dirt/play', toDirt(hap, cps))))
  },
  onError: (e) => console.error(e),
})
setTime(() => scheduler.now())

// ── Transport: the display's play and pause buttons, and --paused ──
// scheduler.now() reads 0 while stopped and stop() zeroes lastEnd, so the position is kept here and put
// back before start(). lastEnd is the cycle the last tick queried up to: every event before it is
// already sent, so a resume from there repeats nothing and skips nothing; resume() also waits out what is left of
// the last tick's window, so the first new notes follow that tail instead of landing on top of it. scheduler.pause() is no help:
// it stops the ticks, but the clock keeps counting, and the song resumes where it would have been.
// lastEnd is not documented @strudel/core API, so packages/core pins the version: after an upgrade, check a
// pause and a resume against the timetags of the OSC bundles before trusting them.
let held = 0
// the cycle you hear now, or the one the song is held on while stopped
const heard = () => (scheduler.started ? scheduler.now() - LATENCY * scheduler.cps : held)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const heldAt = () => songTime(songBar(held, loop), scheduler.cps, display.bars ?? undefined)
// Stand on `held` with nothing playing: the playhead jumps there. (A pause is the one stop that does not call this:
// what was sent still sounds, so its anchor stays and the playhead runs on to `held`.)
const hold = () => {
  display.held = held
  display.anchor = null
  display.floor = null
  display.tail = null
}

const pause = () => {
  if (!scheduler.started) return
  held = scheduler.lastEnd
  scheduler.stop()
  report()
  stats.events = 0
  display.playing = false
  display.held = held
  display.tail = null
  show()
  console.log(`⏸ ${clock()} paused at ${heldAt()}`)
}

const resume = async () => {
  if (scheduler.started) return
  const tick = scheduler.lastTick
  // after a pause its anchor is still the page's (what was sent plays on); after a seek or a loop change the page
  // is told the old position is gone
  const outgoing = display.playing || !display.anchor ? null : { ...display.anchor, floor: display.floor }
  // A stop a moment ago (a seek, the loop or a range, while playing) leaves the last tick's window sent, up to the
  // clock's lookahead ahead of now. start() puts the first tick at now + minLatency, so the new notes would sound up
  // to that much (0.14 to 0.24 s) before the tail's end. Wait until the tail ends: after a real pause it already has.
  const tail = scheduler.lastTick + scheduler.clock.duration - (now() + scheduler.clock.minLatency)
  if (tail > 0) await sleep(tail * 1000)
  scheduler.lastEnd = held
  stats.anchored = false
  await scheduler.start()
  // the first tick fixes which cycle sounds when (its begin sounds at its phase + latency): tell the page now,
  // not at the first event, which a rest can put bars away
  for (let i = 0; i < 50 && scheduler.lastTick === tick; i++) await sleep(10)
  display.anchor = { cycle: scheduler.lastBegin, at: toUnix(scheduler.lastTick + LATENCY), cps: scheduler.cps }
  display.floor = held
  display.tail = outgoing
  display.playing = true
  display.held = null
  show()
  console.log(`▶ ${clock()} playing from ${heldAt()}`)
}

// the scheduler cycle that plays song bar `bar` (songBar's other way): a looped play counts its `from` bar as cycle 0
const cycleOf = (bar) => (loop ? bar - loop.from : bar)

// Move to a song bar, playing or not. While playing it is a pause and a resume in one go (the page is not told it
// stopped), so the next notes are the new bar's; notes already ringing ring out, as for a pause. A bar outside
// the song's loop is ignored: the transport follows the loop.
const seek = async (bar) => {
  if (!Number.isFinite(bar) || bar < 0) return
  if (loop && !(bar >= loop.from && bar < loop.to)) return
  const wasPlaying = scheduler.started
  if (wasPlaying) {
    report()
    stats.events = 0
    scheduler.stop()
  }
  held = cycleOf(bar)
  if (wasPlaying) return resume()
  hold()
  show()
  console.log(`⏭ ${clock()} at ${heldAt()}`)
}

// what `apply` was given last: the loaded track, its patterns before the loop is put round them
let loaded = null
const looped = (p) => (loop ? p.ribbon(loop.from, loop.to - loop.from) : p)
// what the loop button turns on: the --from/--to range if there was one, else the whole song if the track says how long
const loopable = () => region ?? cliLoop ?? (loaded?.bars ? { from: 0, to: loaded.bars } : null)

const apply = (track) => {
  loaded = track
  if (wholeSong) {
    loop = track.bars ? { from: 0, to: track.bars } : null
    wholeSong = !!loop
  }
  // a save that shortens the song: the dragged bars are cut to it, or gone when none of them are left
  if (region && track.bars && region.to > track.bars) {
    const was = region
    region = was.from < track.bars ? { from: was.from, to: track.bars } : null
    if (loop?.from === was.from && loop.to === was.to) {
      loop = region ?? loopable()
      wholeSong = !region && !!loop && !cliLoop
    }
  }
  display.loop = loop
  display.region = region
  display.loopable = !!loopable()
  display.bpm = track.bpm
  display.bars = track.bars
  display.muted = track.muted ?? null
  const pattern = looped(track.full)
  midiStore.keys = track.keys && { ...track.keys, pattern: looped(track.keys.pattern) }
  midiStore.instruments = Object.fromEntries(
    Object.entries(track.instruments).map(([page, one]) => [page, { ...one, pattern: looped(one.pattern) }]),
  )
  playing = pattern
  scheduler.setCps(track.bpm / 60 / 4)
  return scheduler.setPattern(pattern)
}

// Put the loop on the bars `next`, or off (null), playing or not. The song carries on from the bar it stands on (what
// the scheduler has sent is never sent again, and nothing is skipped); a loop it stands outside of starts at the
// loop's first bar. Notes already sent or ringing ring out, as for a pause.
const moveLoop = async (next) => {
  wholeSong = !!next && !region && !cliLoop
  if (next ? loop?.from === next.from && loop.to === next.to : !loop) return
  const wasPlaying = scheduler.started
  const at = songBar(wasPlaying ? scheduler.lastEnd : held, loop) // the song bar everything before is sent for
  if (wasPlaying) {
    report()
    stats.events = 0
    scheduler.stop()
  }
  loop = next
  await apply(loaded)
  held = cycleOf(!loop || (at >= loop.from && at < loop.to) ? at : loop.from)
  console.log(loop ? `🔁 ${clock()} looping bars ${loop.from}–${loop.to}` : `➡ ${clock()} loop off, playing on`)
  if (wasPlaying) return resume()
  hold()
  show()
}

// The loop button: on goes to the bars loopable() names. Nothing to turn on (no dragged bars, no --from/--to, no
// BARS): ignored.
const setLoop = async (on) => {
  const next = on ? loopable() : null
  if (on && !next) return
  return moveLoop(next)
}

// Loop these bars, dragged on the display's ruler: the loop goes on at them, and stays theirs until they are
// cleared. A range that is no range, or runs past the song's BARS, is ignored. (A track with no BARS has no end
// to run past: --from/--to loops one too.)
const setRegion = async ({ from, to }) => {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to <= from) return
  if (loaded?.bars && to > loaded.bars) return
  region = { from, to }
  await moveLoop(region)
  display.region = region
  show()
}

// Forget the dragged bars. A loop that was on them goes back to what the button had before (--from/--to, else the
// whole song); a loop that was off stays off.
const clearRegion = async () => {
  if (!region) return
  region = null
  display.region = null
  if (!loop) return show()
  await moveLoop(loopable())
}

// ── Live keys: sent straight away, not through the schedule ──
// superdirt/midi.scd plays each note and remembers it by id, so the key coming
// up (or the pedal) can fade that one note out, and a knob can reshape it
let noteId = 0
const down = new Map()
// every note still ringing: id → the hit it was taken from (song time), its key
// velocity and starting gain
const sounding = new Map()
const pedal = { down: false, held: new Set() }
// knob readout: endless encoders have no start or end to look at, so print where
// each one is while it turns, at most every 150 ms, plus once more when it stops
// The channel is printed too: a MiniLab memory (Shift + pad) set to its own
// channel shows which memory the knob was turned in
const shown = new Map()
const showKnob = (n, value, channel) => {
  const bar = '▮'.repeat(Math.round(value / 12.7)).padEnd(10, '▯')
  const i = KNOBS.indexOf(n)
  const name = i < 0 ? `cc(${n})` : `knob(${i + 1})`.padEnd(8) + ` cc(${n})`.padEnd(8)
  // the page this channel is (lib/controllers/), and what the track's controls.js
  // puts on this knob there
  const page = (controller.pages?.indexOf(channel) ?? -1) + 1
  const moves = i < 0 ? null : (midiStore.names?.[`${page || ''}:${i + 1}`] ?? midiStore.names?.[`:${i + 1}`])
  const where = page ? `page ${page}` : `ch ${channel}`
  console.log(
    `MIDI ${where.padEnd(7)} ${name}  ${bar}  ${(value / 127).toFixed(2)}  (raw ${value})${moves ? `  → ${moves}` : ''}`,
  )
}
const readout = (n, value, channel) => {
  const knob = shown.get(`${channel}:${n}`) ?? { at: 0 }
  shown.set(`${channel}:${n}`, knob)
  clearTimeout(knob.stop)
  if (performance.now() - knob.at > 150) {
    knob.at = performance.now()
    showKnob(n, value, channel)
  } else knob.stop = setTimeout(() => showKnob(n, value, channel), 150)
}
let hinted = false

// the hit in `pattern` nearest to `at`: its sound, filters and space for the key.
// Only hits you can hear (not a silent tick carrying the room), and further out
// when the part rests here: the pad's page plays the pad after its last chord too
const nearest = (pattern, at) => {
  for (const reach of [1, 8, 64, 256]) {
    const hap = pattern
      .queryArc(at - reach, at + reach)
      .filter((h) => h.hasOnset() && (h.value.gain ?? 1) > 0)
      .reduce((best, h) => (!best || Math.abs(h.whole.begin - at) < Math.abs(best.whole.begin - at) ? h : best), null)
    if (hap) return hap
  }
  return null
}

// the instrument the keys play: the page in use (the last knob turned there),
// else the part in midi(), else the first page's
const instrument = () =>
  midiStore.instruments?.[midiStore.page] ?? midiStore.keys ?? Object.values(midiStore.instruments ?? {})[0]

const noteOff = (id) => {
  sounding.delete(id)
  dirt.send(message('/dstudio/key/off', [id]))
}

// a key's params from the part's hit: the key's velocity on top of the part's own
const keyParams = (hap, velocity, cps) =>
  toDirt(
    hap.withValue((v) => ({ ...v, velocity: (v.velocity ?? 1) * (velocity / 127) })),
    cps,
  )

// a MIDI key number as a note name: 45 → A2 (60 is C4, as strudel spells them)
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const noteName = (key) => `${NAMES[key % 12]}${Math.floor(key / 12) - 1}`

const keyDown = (key, velocity) => {
  const keys = instrument()
  if (!keys) {
    if (!hinted) console.log('MIDI: no instrument — wrap a part in midi() (lib/midi.js), e.g. throws: midi(throws)')
    hinted = true
    return
  }
  // each key as it's pressed, to read back what was played
  console.log(`MIDI key ${noteName(key)} (${key})  velocity ${velocity}${keys.name ? ` → ${keys.name}` : ''}`)
  // the bar you hear: the scheduler's clock runs LATENCY ahead
  const cps = scheduler.cps
  const hap = nearest(keys.pattern, heard())
  if (!hap) return
  // the key fades out as the part's notes do (the pad's long release), else midi()'s
  const params = { ...keyParams(hap, velocity, cps), midinote: key, sustain: keys.hold }
  params.fadeTime = params.release ?? keys.release
  // the key holds as long as it's down. SuperDirt's envelope (on whenever attack or
  // release is set) holds for `hold`, which is 0 unless the part sets one, so a
  // part with only attack and release died after them however long the key was
  // down. A part that sets its own hold (subFlow holds each chord's length) gets
  // the key's instead too
  if (params.hold !== undefined || params.attack !== undefined || params.release !== undefined) params.hold = keys.hold
  delete params.freq
  if (down.has(key)) keyUp(key)
  const id = ++noteId
  down.set(key, id)
  sounding.set(id, { at: hap.whole.begin.valueOf(), velocity, gain: params.gain, pattern: keys.pattern })
  dirt.send(message('/dstudio/key/on', [id, ...Object.entries(params).flat()]))
}

const keyUp = (key) => {
  const id = down.get(key)
  if (id === undefined) return
  down.delete(key)
  if (pedal.down) pedal.held.add(id)
  else noteOff(id)
}

// ── Live space: a knob turn reaches the echoes and reverb already ringing ──
// SuperDirt's delay and reverb belong to the orbit and take their settings from
// the latest event there. So on a turn each orbit gets a silent event carrying its
// part's settings as they are now. Hits already queued (LATENCY ahead) still carry
// the old values: one more silent event after they've played makes the turn stick
// d-studio's own orbit settings too (superdirt/space.scd, spring.scd, drive.scd), so they
// answer a turn as fast as SuperDirt's
const SPACE = [
  'delay',
  'delaytime',
  'delayfeedback',
  'lock',
  'room',
  'size',
  'delayfreq',
  'delaywidth',
  'delayroom',
  'delaydiffuse',
  'delayspread',
  'delaywander',
  'drylevel',
  'spring',
  'springdecay',
  'springtone',
  'drive',
  'drivetone',
  'drivelpf',
]
let playing = silence
const space = () => {
  const cps = scheduler.cps
  const at = heard()
  const closest = new Map()
  // a muted part isn't playing, but its keys are: its orbit follows the knobs too
  const muted = midiStore.keys?.muted ? midiStore.keys.pattern.queryArc(at - 1, at + 1) : []
  for (const hap of [...playing.queryArc(at - 1, at + 1), ...muted]) {
    if (!hap.hasOnset()) continue
    const orbit = hap.value.orbit ?? 0
    const best = closest.get(orbit)
    if (!best || Math.abs(hap.whole.begin - at) < Math.abs(best.whole.begin - at)) closest.set(orbit, hap)
  }
  return [...closest].flatMap(([orbit, hap]) => {
    const p = toDirt(hap, cps)
    const settings = Object.fromEntries(SPACE.filter((k) => p[k] !== undefined).map((k) => [k, p[k]]))
    if (!Object.keys(settings).length) return []
    return [message('/dirt/play', { s: 'dclick', gain: 0, sustain: 0.02, orbit, cps, ...settings })]
  })
}
const sendSpace = (ahead) => {
  const at = toUnix(now() + ahead)
  for (const m of space()) dirt.send(bundle(at, m))
}
// held keys follow the knobs too: what can change in a note while it rings
// (the filters' cutoff and resonance, phaser, the synth's voice, pan) goes
// straight to its synths. Level as amp, relative to where the note started
// (SuperDirt's amp is 0.4 × gain⁴, and the note's gain is fixed at its start)
const LIVE = ['cutoff', 'resonance', 'hcutoff', 'hresonance', 'phaserrate', 'phaserdepth', 'voice', 'pan']
const reshape = () => {
  const cps = scheduler.cps
  for (const [id, note] of sounding) {
    // the same hit of its own instrument again (its random nudges are fixed by
    // time), with the knobs as they are now
    const hap = nearest(note.pattern, note.at)
    if (!hap) continue
    const p = keyParams(hap, note.velocity, cps)
    const live = LIVE.filter((k) => p[k] !== undefined).flatMap((k) => [k, p[k]])
    dirt.send(message('/dstudio/key/set', [id, ...live, 'amp', 0.4 * (p.gain / note.gain) ** 4]))
  }
}

let spaceTimer
let spaceSettle
const turnSpace = () => {
  // at most every 40 ms while turning
  spaceTimer ??= setTimeout(() => {
    spaceTimer = null
    sendSpace(0.03)
    reshape()
  }, 40)
  clearTimeout(spaceSettle)
  spaceSettle = setTimeout(() => sendSpace(LATENCY + 0.05), 100)
}

const knob = (n, value, channel) => {
  // the sustain pedal holds the notes whose keys come up until it's released
  if (n === 64) {
    pedal.down = value >= 64
    if (pedal.down) return
    pedal.held.forEach(noteOff)
    pedal.held.clear()
    return
  }
  midiStore.cc[n] = value / 127
  ;(midiStore.channels[channel] ??= {})[n] = value / 127
  // a knob turned on a page with an instrument hands the keys to it. The MiniLab
  // sends nothing when you switch memory, so a turn is the first sign of it
  const page = (controller.pages?.indexOf(channel) ?? -1) + 1
  if (midiStore.instruments?.[page] && midiStore.page !== page) {
    midiStore.page = page
    console.log(`MIDI keys → ${midiStore.instruments[page].name} (page ${page})`)
  }
  readout(n, value, channel)
  turnSpace()
}

// pads (lib/controllers/) aren't keys: they print which pad, for now, and play nothing
const padOf = (note, channel) =>
  channel === controller.pads?.channel ? controller.pads.notes.indexOf(note) + 1 || null : null
// MIDI lines from the first scan wait for the header, which shows them as one row
const startupMidi = []
let booting = true
const closeMidi = listen({
  onNoteOn: (key, velocity, channel) => {
    const pad = padOf(key, channel)
    if (pad) console.log(`MIDI pad(${pad})  velocity ${velocity}`)
    else keyDown(key, velocity)
  },
  onNoteOff: (key, channel) => padOf(key, channel) || keyUp(key),
  onCC: knob,
  log: (line) => (booting ? startupMidi.push(line) : console.log(line)),
})

// ── Boot ──
try {
  const track = await load()
  await apply(track)
  if (!flags.paused) {
    await scheduler.start()
    display.playing = true
  } else display.held = held
  show()
  const length = track.bars ? ` · ${mmss(track.bars / (track.bpm / 240))} (${track.bars} bars)` : ''
  const looping = loop ? ` · looping bars ${loop.from}–${loop.to}` : ''
  const pages = Object.entries(track.instruments).map(([page, { name }]) => `${page} ${name}`)
  const keys = pages.length ? ` · keys by page: ${pages.join(' · ')}` : track.keys ? ' · keys: midi()' : ''
  const muted = track.muted ? ` · ${track.muted}: the keys only` : ''
  const waiting = flags.paused ? ' · paused: press play in the display' : ''
  if (interactive) {
    // a header; the live line below it carries the position
    const row = (label, text) => console.log(`  ${dim(label.padEnd(6))} ${text}`)
    console.log(`${bold('d-studio play')} ${trackName}`)
    row('tempo', `${track.bpm} BPM${length}${looping} · ${LATENCY * 1000} ms latency`)
    row('lanes', track.lanes.join(' '))
    if (keys) row('keys', keys.replace(/^ · (keys( by page)?: )?/, ''))
    if (muted) row('muted', muted.replace(/^ · /, ''))
    const devices = startupMidi.filter((l) => l.startsWith('MIDI ✓ ')).map((l) => l.slice(7))
    row('midi', devices.length ? devices.join(' · ') : dim('no controller (plug one in any time)'))
    if (waiting) row('', yellow(waiting.replace(/^ · /, '')))
  } else {
    console.log(
      `${flags.paused ? '⏸' : '▶'} ${trackName} · ${track.bpm} BPM${length}${looping} · ${LATENCY * 1000} ms latency · lanes: ${track.lanes.join(' ')}${keys}${muted}${waiting}`,
    )
  }
  if (!interactive) startupMidi.forEach((line) => console.log(line))
  booting = false
  live = startLive()
} catch (err) {
  console.error(`✗ ${trackName}: ${err.message}`)
  process.exit(1)
}

// ── Live line: where the song is, and the keys that drive the same transport as the display's buttons ──
function startLive() {
  const line = () => {
    const playing = scheduler.started
    // the scheduler runs LATENCY ahead of what you hear; before the first tick that is below 0
    const at = songBar(Math.max(0, heard()), loop)
    const bars = display.bars
    const lateNow = lastCycle && lastCycle.headroom < 0
    return fit([
      playing ? `${green('▶')} ${bold(trackName)}` : `${yellow('⏸')} ${bold(trackName)}`,
      // past BARS the song has looped on: songTime shows the pass, the bar counts again from 0
      `bar ${Math.floor(bars ? at % bars : at)}${bars ? ` / ${bars}` : ''}`,
      songTime(at, scheduler.cps, bars ?? undefined),
      dim(`${Math.round(scheduler.cps * 240)} BPM`),
      ...(loop ? [`⟲ ${loop.from}–${loop.to}`] : []),
      ...(lastCycle ? [(lateNow ? red : dim)(`${lastCycle.events} ev · ≥${Math.round(lastCycle.headroom)} ms`)] : []),
      dim(`[space] ${playing ? 'pause' : 'play'} [←→] bar [l] loop [v] cycles [q] quit`),
    ])
  }
  // one transport command at a time: a key held down must not interleave pauses and resumes
  let queue = Promise.resolve()
  const run = (fn) => {
    queue = queue.then(fn).catch((err) => console.error(`✗ ${clock()} ${err.message}`))
  }
  const bar = () => Math.floor(songBar(Math.max(0, heard()), loop))
  // what you hear lags the seek by LATENCY: presses in quick succession step from the bar the last one chose
  let chosen = null
  let chosenTimer
  const step = (by) => {
    const to = (chosen ?? bar()) + by
    chosen = to
    clearTimeout(chosenTimer)
    chosenTimer = setTimeout(() => (chosen = null), 1000)
    run(() => seek(to))
  }
  const handlers = {
    space: () => run(() => (scheduler.started ? pause() : resume())),
    left: () => step(-1),
    right: () => step(1),
    0: () => run(() => seek(loop?.from ?? 0)),
    l: () => run(() => setLoop(!loop)),
    v: () => {
      cycleLog = !cycleLog
      console.log(dim(cycleLog ? '── every cycle on (v to hide) ──' : '── only late cycles ──'))
    },
    q: () => process.emit('SIGINT'),
    '\x03': () => process.emit('SIGINT'),
  }
  return liveLine(line, (key) => handlers[key]?.())
}

// ── Hot reload: any save in tracks/ or lib/ ──
// all of tracks/, not just this one: a track can play another's parts
// (arctic-circle-node-mix wraps arctic-circle, lantern-ambient borrows from harbor)
let pending
const reload = () => {
  clearTimeout(pending)
  pending = setTimeout(async () => {
    try {
      const track = await load()
      await apply(track)
      show()
      console.log(`↻ ${clock()} updated · lanes: ${track.lanes.join(' ')}`)
    } catch (err) {
      console.log(`✗ ${clock()} ${err.message} — still playing the last good version`)
    }
  }, 60)
}
for (const dir of [TRACKS, new URL('lib/', ROOT)]) {
  watch(dir, { recursive: true }, (_event, file) => file?.endsWith('.js') && reload())
}

// ── Commands from the display's buttons: asked for every 150 ms, at the dev server the clock goes to ──
const COMMANDS = {
  play: () => resume(),
  pause: () => pause(),
  seek: ({ bar }) => seek(bar),
  loop: ({ on }) => setLoop(on),
  region: (bars) => setRegion(bars),
  clearRegion: () => clearRegion(),
}
let asking = false
const ask = async () => {
  if (asking) return
  asking = true
  try {
    const batch = await fetch(CONTROL, { headers: { 'x-d-studio': '1' }, signal: AbortSignal.timeout(500) })
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
    // A drag on the ruler sends a seek each time it enters a bar, faster than the engine can pause and resume. Seeks
    // that follow each other are one: the last, which is where the pointer is. Anything between two seeks stays.
    for (const [i, request] of batch.entries()) {
      if (request.command === 'seek' && batch[i + 1]?.command === 'seek') continue
      try {
        await COMMANDS[request.command]?.(request)
      } catch (err) {
        console.error(`✗ ${clock()} ${request.command}: ${err.message}`)
      }
    }
  } finally {
    asking = false
  }
}
const commands = setInterval(ask, 150)

process.on('SIGINT', async () => {
  live?.stop()
  live = null
  // nothing left ringing for hold seconds after the engine is gone
  ;[...down.values(), ...pedal.held].forEach(noteOff)
  closeMidi()
  scheduler.stop()
  report()
  dirt.close()
  clearInterval(heartbeat)
  clearInterval(commands)
  display.playing = false
  await show()
  process.exit(0)
})
