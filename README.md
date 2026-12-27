# D-Studio

[![CI](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml)

D-Studio is a framework for writing music as code. A track is a JavaScript
module that exports a tempo and a set of parts. The engine schedules the parts
and sends them to [SuperCollider](https://supercollider.github.io/)'s SuperDirt,
which makes the sound. Because a song is just files, you can keep it in git,
review changes as diffs, and share a bass line as a function.

![The timeline: one row per part, the whole song on one screen](docs/images/timeline.png)

## A track

```js
import { sound, note, stack } from '@strudel/core'

export const BPM = 120
export const BARS = 4

export const parts = {
  kick: sound('bd*4').bank('RolandTR909').gain(0.9),
  pad: stack(note('c3').sound('dstudiopad').clip(1).gain(0.3), note('g3').sound('dstudiopad').clip(1).gain(0.22)),
}
```

Patterns use [Strudel](https://strudel.cc)'s notation. Each key of `parts` is
one row on the timeline. Parts can live in their own files and import shared
helpers like any other module.

While `npm run play` is running, saving a file the track imports replaces the
pattern and the clock keeps going. Here the bass is cut short at bar 40, then
put back:

![Saving bass.js changes the timeline live, with no restart](docs/images/hot-swap.gif)

## What's around it

- **Sound.** SuperDirt plays your tracks, so any SuperCollider synth and any
  audio file can be a sound. A master chain (EQ, glue, tape, limiter) is built
  in.
- **Display.** `npm run display` opens a timeline in the browser with looping,
  seeking, level meters and loudness. It shows what the engine is doing and has
  no audio of its own.
- **Spatial.** `.pan`, `.sphere`, `.azim` and `.elev` place a part around the
  listener. The spatial view draws where each part sits, from the real signal.
- **MIDI.** Play a part from a keyboard, or map knobs to values.
- **Offline.** `npm run export` renders a track to WAV. `npm run test` flags any
  part that is silent. `npm run check` parses every part without audio.

![The spatial view: where each part sits around the listener](docs/images/spatial.gif)

## Install

You need macOS, Node.js and SuperCollider (`brew install --cask supercollider`,
then open it once). The packages are on GitHub Packages, which needs a token
with `read:packages`. [Getting started](docs/getting-started.md) has the details.

```sh
export NPM_TOKEN=<token with read:packages>
curl -fsSL https://raw.githubusercontent.com/d-studio-labs/d-studio/main/packages/create/create.sh | sh -s my-track
cd my-track
npm run dirt-install   # once per machine: SuperDirt
npm run samples        # drum machine samples (909 + 808)
npm run dirt           # terminal 1: wait for "SUPERDIRT READY"
npm run play           # terminal 2: starts the clock
```

Edit a file in `tracks/velvet/` and save. Run `npm run display` in a third
terminal for the timeline.

## Documentation

| Page                                       | Contents                                             |
| ------------------------------------------ | ---------------------------------------------------- |
| [Getting started](docs/getting-started.md) | Install, token, scaffolding, project shape           |
| [Your own synths](docs/synths.md)          | Write a SuperCollider synth and use it in a track    |
| [Your own samples](docs/samples.md)        | Add audio files, download drum machine banks         |
| [MIDI controllers](docs/midi.md)           | Knobs as live values, keys as an instrument          |
| [The display](docs/display.md)             | Timeline, transport, loops, meters, spatial view     |
| [The CLI](docs/cli.md)                     | Every command, environment variables, helper exports |
| [Contributing](docs/contributing.md)       | Repo layout, internals, running from source          |

## Why isn't there a web version?

The sound is made by SuperCollider, which runs on your computer. The synths,
master chain, spring reverb and 3D placement are SuperCollider code, and a
browser has a different audio engine. A web version would mean rewriting all of
them, and it would sound different. The workflow also depends on local files:
saving a file hot-swaps the pattern, and samples and exports are plain folders.

If you want music as code in a browser tab, use [Strudel](https://strudel.cc).
D-Studio uses its pattern language, so what you learn there carries over.

## Status

Early, but public and usable. `@d-studio-labs/core` and `@d-studio-labs/synths`
are on GitHub Packages. `examples/playground` is a project that depends on them
and shows the intended layout.

## License

[AGPL-3.0-or-later](LICENSE)
