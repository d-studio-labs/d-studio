# D-Studio

[![CI](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml)

## Overview

D-Studio is a framework for writing music as code. A track is a JS file
that defines a BPM and a set of parts. The engine schedules the parts and
sends them to SuperCollider's SuperDirt, which makes the sound. The same track
can also be rendered to WAV, checked for silent parts, or displayed in the
browser. While a track is playing, saving a file it imports replaces the
running pattern without stopping the clock.

Basic use:

1. Install SuperCollider (`brew install --cask supercollider`).
2. Create a project (see [Make your own](#make-your-own)):
   `curl -fsSL https://raw.githubusercontent.com/d-studio-labs/d-studio/main/packages/create/create.sh | sh -s my-track`
3. Start SuperDirt in one terminal: `npm run dirt` (wait for `SUPERDIRT READY`).
4. Start the clock in a second terminal: `npm run play`.
5. Edit a file in `tracks/<name>/` and save.

Your project is a separate repo that depends on `@d-studio-labs/core`. This
repo contains only the framework: the engine, the composition helpers and the
SuperDirt setup. The scaffolded project includes two tracks, `hello` (minimal)
and `velvet` (a full arrangement).

Other commands: `npm run check` (parse patterns, no audio),
`npm run export -- <track>` (render to WAV), `npm run display` (the
**timeline** of the song in the browser, plus a **spatial** tab: where the sound sits round the listener).

The packages are on GitHub Packages, which requires a token with
`read:packages` in `NPM_TOKEN` (see [Status](#status)).

## Guide

### 0. Create a workspace

A workspace is a folder with a `package.json` that depends on
`@d-studio-labs/core`. The scaffolder creates it. SuperCollider must be
installed first (`brew install --cask supercollider`, then open it once for
Gatekeeper):

```sh
export NPM_TOKEN=<token with read:packages>   # once, see Status below
curl -fsSL https://raw.githubusercontent.com/d-studio-labs/d-studio/main/packages/create/create.sh | sh -s my-track
cd my-track
npm run dirt-install   # once per machine: SuperDirt quarks
npm run samples        # drum machine samples (909 + 808)
npm run dirt           # terminal 1: wait for "SUPERDIRT READY"
npm run play           # terminal 2: the clock. Edit tracks/velvet and save
```

Project layout: `tracks/` (songs), `synths/` (your own SynthDefs), `samples/`
(audio files, created by `npm run samples`), `exports/` (rendered WAVs). A new
track is a new folder under `tracks/` with an `index.js` that exports `BPM` and
`parts`; play it with `npm run play -- <folder>`.

### 1. Create your own synth

Synths are SuperCollider `SynthDef`s. Any `.scd` file in your project's
`synths/` folder is loaded when SuperDirt boots.

1. Create `synths/mysaw.scd`:

   ```supercollider
   (
   SynthDef(\mysaw, { |out, sustain = 1, pan, freq = 440, speed = 1, accelerate = 0, detune = 0.2|
     var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
     var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
     var sound = Mix(Saw.ar(f * ([-1, 0, 1] * detune).midiratio)) * 0.3;
     Out.ar(out, DirtPan.ar(sound, ~dirt.numChannels, pan, env));
   }).add;
   )
   ```

2. Restart `npm run dirt` (synths are read at boot; `play` can keep its
   terminal).
3. Use it from a track like any sound: `note("c2 eb2 g2").s("mysaw")`. Extra
   arguments of the SynthDef (here `detune`) become pattern controls:
   `.detune(0.4)`.

A SynthDef should take `sustain`, `freq`, `pan`, `speed` and `accelerate`, end
in `DirtPan.ar`, and use `doneAction: 2` so notes free themselves. Use core
UGens only if it has to work without sc3-plugins. `synths/d-studio.scd` in the
starter project has working examples.

### 2. Load custom samples

Put audio in `samples/<name>/` — one folder per sound, the folder name is the
sound's name. `.wav`, `.aiff` and `.flac` work.

```
samples/
  mykick/      kick1.wav  kick2.wav
  vox/         hello.wav
```

Restart `npm run dirt` (samples are loaded at boot), then:

```js
s('mykick') // first file
s('mykick:1') // second file (files are sorted by name)
s('vox').speed(0.5)
```

`npm run samples` downloads Roland TR-909 and TR-808 into the same layout
(`RolandTR909_bd`, …). For other drum machines pass bank names:
`npm run samples -- RolandTR707 LinnDrum`. `samples/` is gitignored — keep
your own recordings backed up elsewhere or remove it from `.gitignore`.

### 3. Connect your MIDI controller

1. Plug it in (USB). `npm run play` scans for devices every 2 seconds, so you
   can do it before or after starting. It prints `MIDI ✓ <device name>`
   when it's found.
2. Touch a knob or key: the engine prints what arrived (CC number or note).
3. Use knobs as live values and keys as a playable instrument:

   ```js
   import { cc, knob, around, midi } from '@d-studio-labs/core/midi'

   note('c2 eb2 g2').s('mysaw').lpf(cc(74).range(300, 3000)) // CC 74 → filter, 0–1 scaled
   // …or by place on the controller: knob(1) … knob(16)
   // …or as a multiplier around what the track wrote: .mul(gain(around(7, 0, 2)))

   export const parts = {
     bass: midi(bass), // keys also play this part's sound
     lead: midi(lead, { muted: true }), // part stays silent, only your keys play it
   }
   ```

Knobs must send absolute 0–127 values (not relative). The built-in mapping
(`knob(i)`, pages, pads) is for the **Arturia MiniLab mkII**
(`packages/core/lib/controllers/arturia-minilab-mk2.js`). For another
controller `cc(n)` works as is with whatever CC numbers it sends; for
`knob(i)` copy that file, fill in your device's CC numbers, and point
`lib/midi.js` at the copy. MIDI is read by the engine, so it works with
`npm run play`, not in the browser.

## Status

Early, but public and usable today. `@d-studio-labs/core` and
`@d-studio-labs/synths` are published to GitHub Packages (not the public npm
registry) — real, tagged, installable dependencies (see "Make your own"
below) — using them doesn't require this monorepo. `examples/playground` is
a real consumer of it too (not a copy of its code) and is the best place to
see the intended shape of a project that depends on it.

GitHub Packages requires auth even to install a public package: create a
token with the `read:packages` scope
(https://github.com/settings/tokens), `export NPM_TOKEN=<it>`, and the
scaffolded project's `.npmrc` picks it up automatically.

## Make your own

```sh
curl -fsSL https://raw.githubusercontent.com/d-studio-labs/d-studio/main/packages/create/create.sh | sh -s my-track
```

One command, nothing to clone first — just `curl`, `tar`, `sed` and `npm` on
your machine. Leave off `-s my-track` and it prompts for a name instead
(only when run from a terminal — a name is required in a non-interactive
context like CI).

What it does: downloads `packages/create/templates/project/` from this
repo's `main` branch, fills in the project name everywhere it appears, fills
in your git `user.name` and the current year into `LICENSE`, then runs `npm
install`. Refuses to run if a directory with that name already exists.

What you get: `my-track/` matching the shape in
["A project that depends on it"](#a-project-that-depends-on-it) below —
ESLint/Prettier already wired up, an all-rights-reserved `LICENSE` to swap
out if you want something more permissive, and two starter tracks:
`tracks/hello/` (minimal, delete once you've got the hang of it) and
`tracks/velvet/` (a fuller, fully-arranged example — see its own README).
`tracks/.default` is set to `velvet`, so a bare `npm run play` plays that
one.

It finishes by printing the same one-time setup as
[Try it](#try-it-examplesplayground) below:

```
cd my-track
npm run dirt-install   # one-time: SuperCollider quarks (needs SuperCollider installed)
npm run samples        # download drum machine samples
npm run dirt           # boot SuperDirt; wait for "SUPERDIRT READY"
npm run play           # (in another terminal) start the clock
```

**Maintaining the template:** `tracks/hello/`, `tracks/velvet/` and
`synths/d-studio.scd` in the template are hand-copies of the same files in
`examples/playground` (the source of truth for both). Edit a track in
`examples/playground`, then run `packages/create/sync.sh` from the repo
root to copy those changes into the template before publishing — it leaves
template-only files (`tracks/velvet/README.md`, the template's own
`package.json`/`LICENSE`) alone, and doesn't delete anything, so check `git
status` after if you removed a file on the playground side.

## Try it: `examples/playground`

Prefer to poke at a working example inside this repo first? The fastest way
to hear the engine, from inside this monorepo:

```sh
npm install                      # from the repo root, once
d-studio dirt-install             # one-time: SuperDirt + Dirt-Samples quarks
cd examples/playground
npm run samples                  # download drum machine samples (909 + 808)
npm run dirt                     # boots SuperDirt; wait for "SUPERDIRT READY"
```

In a second terminal:

```sh
cd examples/playground
npm run play                     # starts the clock, plays tracks/velvet (its tracks/.default)
```

Open any file `tracks/velvet/index.js` imports and save — the pattern
hot-swaps while `play` keeps running, the clock never stops. Try
muting/unmuting a line in its `parts` object, or nudging a `.gain()`/`.lpf()`
value, and listen to it change live. There's also `tracks/hello/`, a
minimal two-part example — play it with `npm run play -- hello`.

Other commands, run from inside `examples/playground/` (the same ones listed
under [The CLI](#the-cli) below, scoped to this one project):

```sh
npm run check                     # parses every part, prints events — no audio needed
npm run export -- velvet          # renders to exports/velvet.wav
npm run test -- velvet --from 32  # flags any part that's effectively silent
npm run display                   # timeline and spatial views in the browser; keys 1 timeline, 2 spatial (the sphere)
```

### The timeline view

`npm run display` opens on the **timeline** (key `1`, or `#timeline` in the URL): the whole song on one screen,
and nothing in it edits a part. One row per part; a clip is a run of bars where the part has events (so a part that `during()` keeps
out of the break shows a gap), with its notes drawn inside as bars: pitched parts by pitch, sample parts one
line per sample name. A song too wide for the screen shows each bar's pitch range instead of its notes. The playhead
follows `d-studio play`, including a `--from`/`--to` loop (marked on the ruler). A part played only by the keys
(`midi(p, { muted: true })`) is dimmed and tagged `live keys`. The header on top (the same for both views) shows the song, the transport, the time, the
position as `bar.beat.16th`, the BPM, 4/4 and the track's `KEY`. With more parts than fit (a row is at least 56 px)
the rows scroll with the mouse wheel. A track with no `BARS` shows the playhead and 32 bars past it.

**Zoom and follow.** Ctrl/cmd + wheel (or a trackpad pinch) zooms round the pointer, down to 4 bars across; the
zoom-in and zoom-out buttons (magnifiers) and the `+` and `-` keys zoom round the playhead, and `0` (or the fit button, `><`) shows the whole song again. The buttons and `follow` are at the right of the footer, and are off while the spatial tab is shown. Shift + wheel
(or a sideways swipe) moves along the song. `f` (or `follow`) keeps the playhead in view: when it reaches the right
edge the view jumps to put it near the left, and it also follows a loop back to its start. Moving by hand turns
follow off. A new track starts from the whole song.

**Transport.** The round button in the middle of the header plays and pauses `d-studio play` (space does the same),
and the one left of it goes back to the start (`Home`). Clicking the bar numbers along the top of the timeline moves
to that bar (the hand cursor shows where a click works), playing or paused: while playing the next notes are that
bar's, while paused only the playhead moves, and play starts from there. The buttons are disabled until `play` is
running. The playhead follows what you hear: the notes already sent (up to the 0.4 s latency) and any held note
ring out, on a pause, a rewind and a seek alike, nothing is silenced, so after a pause the playhead runs on for the
notes still sounding and slows to a stop (the last 0.3 s of that run ease out, like a record spinning down, so it
comes to rest up to 0.3 s after the last note), and playing again starts from there, without a jump, even if you press
it before the playhead has stopped. A seek and a rewind move it at once. A save while paused hot-swaps the track and
stays on the bar. In a loop
(`--from 96 --to 128`) a click outside the loop does nothing and rewind goes to the loop's first bar.
`npm run play -- velvet --paused` starts the engine silent, for the button to start.

The round button right of play (`R`) loops: lit, the song plays round the bars `play` was given with `--from` and
`--to` (a play started with them starts lit), or round the whole song when the track says how long it is (`BARS`).
Unlit, it plays on past the end. Turned on or off while playing, the song carries on from the bar it is on, nothing
repeated and nothing skipped; a loop it is outside of starts at the loop's first bar. A loop of the whole song
follows `BARS` when you save the track. With nothing to loop (no `--from`/`--to`, no `BARS`) the button is
disabled.

With the loop on, dragging across the bar numbers picks the loop's bars: from the bar under the press to the one under
the release, either way round, with a preview while you drag (a move under 4 px is a click, and seeks). With the loop
off the bar numbers only move the playhead, and a drag there scrubs: the playhead follows the pointer bar by bar and
`play` is asked to seek as you go (at most every 80 ms, then once more where you let go). `play` keeps the last of
seeks that arrive together, so the sound never trails behind the pointer. The loop goes on at the picked
bars; `R` turns it off and back on at the same bars, and `Escape` forgets them: a loop that was on goes back to what `R`
had before (`--from`/`--to`, else the whole song), one that was off stays off. Dragging past the edge of a zoomed view
scrolls it, and ends follow; `Escape` during a drag cancels it. Dragging one of the loop's two blue markers moves that
end to the nearest bar line instead, and the other end stays (dragged past it, the range turns round, and it is never
shorter than a bar). The bars are kept by the running `play`, not by the
track: a save that shortens the song cuts them (or drops them, if none are left), and a restart forgets them. A track
with no `BARS` has no song to pick from, so a drag there scrubs, as with the loop off (its ruler is a window that
grows in steps as the playhead passes its end). Play, pause, seek, loop and the loop's bars are
the only things the display can ask of `play`.

**Level meters.** With SuperDirt running, each part's header carries a thin level bar: the part's sound as measured
on its orbit, smoothed like the spatial legend's; a part on several orbits shows the loudest of them. The field is
measured per orbit, so where another part plays on the same orbit, a part's meter is live only while it sounds itself
(inside its clips, plus a bar's tail). With no field arriving (`dirt` not running), the bars are not shown: nothing is
guessed from the score.

**Master meter.** With SuperDirt running, the header ends in a pill with the master bus's sample peak (`peak -3.1 dB`,
the loudest sample of the last 3 s, after the limiter) and its short-term loudness (`-14.2 LUFS`). The loudness is the
estimate the `dirt` console prints (`master peak … ≈ … LUFS`): K-weighted over about 3 s, ungated, so close enough to
compare with a reference, not for mastering; and the peak is a sample peak, not a true peak. Hover for the headroom
to 0 dBFS, and the pill turns light while the limiter (ceiling −1 dB) is reducing the signal. Nothing is shown
while `dirt` is not sending, and on a window narrower than 1150 px, where it would not fit beside the position.

**Git branch.** The footer shows the git branch of the project you run `d-studio display` from, right after the tabs (the
short commit, when HEAD is detached), and follows a checkout within a couple of seconds. It shows nothing when the
project is not in a git repository, or `git` is not installed.

### The spatial view

The **spatial** tab (key `2`, or `#spatial`) shows the sound field
round the listener, as a cloud of points. Front is up the screen from the head at the centre (the light stem
is its nose, the dots either side its ears), left and right are the sides, behind is down the screen. Drag to
look from another side.

- Each part (each orbit) is drawn in its own colour, with a lobe pointing where it sounds: `.pan`, `.sphere`,
  `.azim`, `.spin`, `.roll`, `.elev` and the echoes thrown into the sphere by `.space`.
- The legend lists every part with a level meter and where it sits (`front`, `90° L`, `back ↑12°`, `diffuse`).
  Point at a part to see it alone, click to pin it. A hit lights its part up; a steady sound settles to a dim bed.
- Round the head: the horizon ring with front/left/back/right ticks, a ring overhead, the up-down rings, and the
  ±30° wedge ahead. Sound behind you is dimmer and cooler. Each directed part gets a dot where it sits, a
  line down to the horizon plane when it's above or below it, and a ring spreading out from it on every hit.
  The white needle leans where the amplitude-weighted sum of all the parts' directions points: off-centre
  means the mix leans that way, short means it's wide or diffuse.
- Camera: keys `p` (3/4), `t` (top, left/right spread), `s` (side, height), `l` (low behind on the left) and `f` (from
  ahead) fly there, as do the buttons top left. Cinematic shots, where the camera moves itself: `v` is point of view,
  inside the head with a wide lens, turning to the loudest or latest-hit part; `o` is over the shoulder, behind the
  head looking past it at that part; `z` pushes in with the lens closing, `b` pulls back with it opening, `c` cranes up
  and round. A chosen shot repeats over eight bars, going in and coming back out.
- `a` is auto: it cuts on bar lines between all of those, each shot lasting 4, 8, 12 or 16 bars, and sways slowly in
  the orbit views. A bar always gets the same shot, so a loop repeats. Dragging, wheeling or choosing a view pauses it
  for 8 seconds.
- Masking: when two parts sit close together (a wide sound counts as closer) and share a register
  (each orbit's power is split into below 200 Hz, 200–2000 and above), a pulsing arc joins them, amber going to
  crimson as it crowds. A kick and a centred bass both live low and front, so they get one: that's the real
  overlap, not a fault. `m` or the button toggles it.
- It measures the real sound: `superdirt/space.scd` sends each orbit's first-order ambisonic field 60 times a second
  (UDP, `DSTUDIO_FIELD_PORT`), so it needs `npm run dirt` restarted after updating and `DIRT_SPACE` not `off`.
  With no field arriving (dirt not running, or `off`) it places things from the score instead, with no legend.
- It's drawn with [ogl](https://github.com/oframe/ogl) (WebGL2); only the tab you're on runs.

## Packages

```
packages/
  core/        @d-studio-labs/core — engine, lib, superdirt (see below)
  synths/      @d-studio-labs/synths — the shared filter-envelope SynthDef (d-modules.scd)
  create/      the project scaffolder (curl | sh) — not published, just a script + template
examples/
  playground/  a minimal project that depends on @d-studio-labs/core
```

`@d-studio-labs/synths` is a sibling package under the same npm scope, not a
subpath of `core` — `core`'s `startup.scd` loads it via a relative path
(`../../synths`) that resolves the same way whether you're in this monorepo
or a real install, since both put same-scope packages side by side under
`node_modules/@d-studio-labs/`.

## A project that depends on it

```
my-music/
  package.json       ← "@d-studio-labs/core" as a dependency
  tracks/.default      ← optional: one line, which track `play`/`check` default to
  tracks/<name>/      ← index.js (BPM, parts) + the parts' own files
  synths/*.scd        ← optional: your own SuperDirt synths, loaded after the engine's
  samples/            ← gitignored, from `d-studio samples`
  exports/            ← gitignored, from `d-studio export`
```

`examples/playground` is exactly this shape — read it before writing your
own, or see ["Make your own"](#make-your-own) above to generate it.

## Dependencies

**npm** (installed automatically as dependencies of `@d-studio-labs/core`):

- `@strudel/core`, `@strudel/mini` — the pattern language
- `@julusian/midi` — MIDI controller I/O
- `react`, `react-dom`, `ogl`, `vite`, `@vanilla-extract/css` (and the Vite plugins for it and for React) — the display

**Not npm-installable — set up once on your machine:**

- [SuperCollider](https://supercollider.github.io/) (`brew install --cask supercollider`, then open it once for Gatekeeper)
- SuperDirt + Dirt-Samples quarks, one time: `d-studio dirt-install`
- Optional: **sc3-plugins** (extra SuperDirt UGens) and **ATK** (`Quarks.install("atk-sc3")`, for the ambisonic/binaural echoes — without it, `DIRT_SPACE` falls back to `off`)

Boot it before `d-studio play`/`ping`/`export`: `d-studio dirt` — wait for `SUPERDIRT READY`.

## The CLI

Once `@d-studio-labs/core` is a dependency, its `d-studio` binary is on your
project's `node_modules/.bin`:

```sh
npm install
d-studio check            # headless: parses every part, prints events per cycle (no audio)
d-studio check -- velvet  # just one track
d-studio play             # the engine: Strudel's scheduler in Node → timed OSC to SuperDirt
d-studio play -- velvet --from 0 --to 16   # loop a bar range
d-studio play -- velvet --paused           # start silent: the display's play button starts it
d-studio export -- velvet  # render a track to exports/*.wav
d-studio samples          # download drum machine samples (909 + 808 by default)
d-studio ping             # one sound over OSC, no Strudel: is SuperDirt listening?
d-studio dirt             # boots SuperDirt headless; wait for "SUPERDIRT READY"
d-studio dirt-install     # one-time: SuperDirt + Dirt-Samples quarks
d-studio test -- velvet --from 32   # solo-renders each part, flags any effectively silent one
                                     # (for an arranged track, point --from at a section where
                                     # every part should be active — not bar 0, which may be a
                                     # quiet intro by design)
d-studio display          # timeline and spatial (the ambisonic sphere) in the browser, following d-studio play's clock
```

`d-studio play`/`check` with no track named use `tracks/.default` (one line,
a track's folder name) if the project has one, else whichever track folder
sorts first alphabetically.

Each one needs SuperDirt running (see Dependencies, above) except `check`,
which needs nothing but Node.

## `@d-studio-labs/core`'s exports

| Subpath                       | What                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `@d-studio-labs/core/mod`     | `drift` (perlin), `sweep` (sine), `ramp`, `gate`                                      |
| `@d-studio-labs/core/arrange` | `arrangement(bars)` → `during(…ranges)`, `env(…points)`, `fadeIn`/`fadeOut`           |
| `@d-studio-labs/core/fx`      | echo times, `evolvingFilter`, `dubSpace`, `dubChord`, delay & spring params           |
| `@d-studio-labs/core/drums`   | `heartbeat(root)` — a dark kick tuned to the track's root                             |
| `@d-studio-labs/core/space`   | ambisonic params: `space`, `sphere`, `width`, `roll`, `azim`, `spin`, `elev`, `glide` |
| `@d-studio-labs/core/master`  | `master(n)`, `eqlow`/`eqmid`/`eqhigh`, `mhpf`, `mlpf`, `mres` — the console           |
| `@d-studio-labs/core/midi`    | `midi(part)`, `cc(n)`, `knob(i)`, `around(i, low, high)`, `controls(parts, map)`      |

A track is a folder with an `index.js` exporting `BPM`, optional `BARS`, optional `KEY`
(a label for the display, e.g. `'D min'`), and `parts` (each key one part: a row in the timeline). Saving any file a track imports hot-swaps the
pattern while `d-studio play` runs. See `examples/playground/tracks/velvet/index.js`.

## Layout

```
packages/core/
  engine/       the runtime: scheduling, MIDI in, OSC out, export, the CLI (cli.mjs)
  lib/          composition helpers tracks import (table above)
  superdirt/    startup, master (console, glue/tape/limiter), space (ATK), spring, midi, record
  display/      the browser display (`d-studio display`), see "The display" below
packages/synths/
  d-modules.scd the shared filter-envelope SynthDef, loaded by core's startup.scd
packages/create/
  create.sh     the scaffolder (see "Make your own" above)
  sync.sh       copies tracks/{hello,velvet} + synths/d-studio.scd from
                examples/playground (source of truth) into templates/project/ —
                run after editing a track there, before testing/publishing
  templates/project/   what it copies — a full standalone project, own package.json
```

## The display

`npm run display` serves `packages/core/display/`: a React app in plain JavaScript (`.js` files, JSX included) with
types in JSDoc, checked by `tsc` (`checkJs`). It follows `d-studio play`'s clock; there is no audio, and the only
control is the transport (play and pause).

```
display/app/
  components/   header, footer, tabs and the two views (timeline, spatial), one folder each; styles in name.styles.js
  store/        the state, outside React: the engine's clock and the track (the views read it every frame)
  webgl/        a small OGL helper: surface, instanced quads, frame loop (the timeline draws with it)
```

- **Views** draw on a canvas with their own frame loop and read the store once per frame; text, buttons and
  labels are React/DOM over the canvas. Only the shown view runs.
- **Styles** are [vanilla-extract](https://vanilla-extract.style/) (`*.styles.js` next to the component).
- **Spatial** (`engine/spatial.js`) is still the scene's own file; its buttons and legend are React
  (`components/views/spatial`), talking to it through a small `ui` object.
- **Checks** (run in CI): `npm run lint` and `npm run typecheck` in `packages/core`.
- **Hot reload:** component and style edits are applied in place (Fast Refresh); the store, the views' cache and
  the canvas code reload the page. Saving a track file still hot-swaps the pattern.

## Environment

| Variable             | Default                                                 | What                                                                                                             |
| -------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `DIRT_LATENCY`       | `0.4`                                                   | seconds events go out ahead                                                                                      |
| `DIRT_PORT`          | `57120`                                                 | where the engine sends OSC                                                                                       |
| `DIRT_SPACE`         | `binaural`                                              | `binaural`, `stereo` or `off`                                                                                    |
| `SCLANG`             | `/Applications/SuperCollider.app/Contents/MacOS/sclang` | where sclang lives                                                                                               |
| `STUDIO_URL`         | `http://localhost:5173`                                 | where `d-studio display`'s dev server runs; the engine posts its clock there                                     |
| `DSTUDIO_FIELD_PORT` | `57130`                                                 | UDP port the dirt side sends the spatial view's field and the master meter to, and `d-studio display` listens on |
