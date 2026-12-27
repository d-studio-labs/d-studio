# D-Studio

[![CI](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml)

A framework for writing music as code.

A track is a JavaScript module that exports a tempo and a set of parts. Each
part is a pattern written in Strudel's notation. The engine schedules the parts
and plays them through SuperCollider. Since a song is just files, it works with
git, your editor and CI like any other code.

![The timeline: one row per part, the whole song on one screen](docs/images/timeline.png)

```js
import { sound, note, stack } from '@strudel/core'

export const BPM = 120
export const BARS = 4

export const parts = {
  kick: sound('bd*4').bank('RolandTR909').gain(0.9),
  pad: stack(note('c3').sound('dstudiopad').clip(1).gain(0.3), note('g3').sound('dstudiopad').clip(1).gain(0.22)),
}
```

Saving a file replaces the running pattern without stopping the clock. Here the
bass is cut short at bar 40, then put back:

![Saving bass.js changes the timeline live, with no restart](docs/images/hot-swap.gif)

## Features

- Tracks are plain modules: share a motif as a function, review a mix change as
  a diff, branch an arrangement.
- Sound comes from [SuperCollider](https://supercollider.github.io/): your own
  synths and samples, and a master chain with EQ, glue, tape and a limiter.
- A browser timeline shows every part and the whole arrangement, with looping,
  scrubbing, level meters and loudness.
- Parts can be placed around the listener (`.pan`, `.sphere`, `.azim`, `.elev`),
  with a spatial view of the mix.
- MIDI input: play a part from a keyboard, or map knobs to values.
- Render a track to WAV, or check it for silent parts.

![The spatial view: where each part sits around the listener](docs/images/spatial.gif)

## Quick start

You need macOS, Node.js and SuperCollider (`brew install --cask supercollider`,
then open it once). The packages live on GitHub Packages, so you also need a
token with `read:packages`. See [Getting started](docs/getting-started.md) for
the details.

```sh
export NPM_TOKEN=<token with read:packages>
curl -fsSL https://raw.githubusercontent.com/d-studio-labs/d-studio/main/packages/create/create.sh | sh -s my-track
cd my-track
npm run dirt-install   # once per machine: SuperDirt
npm run samples        # drum machine samples (909 + 808)
npm run dirt           # terminal 1: wait for "SUPERDIRT READY"
npm run play           # terminal 2: starts the clock
```

Open `tracks/velvet/` in your editor, change something and save. In a third
terminal, `npm run display` opens the timeline and spatial view in your browser.

## Documentation

| Page                                       | What's in it                                         |
| ------------------------------------------ | ---------------------------------------------------- |
| [Getting started](docs/getting-started.md) | Install, token, scaffolding, project shape           |
| [Your own synths](docs/synths.md)          | Write a SuperCollider synth and use it in a track    |
| [Your own samples](docs/samples.md)        | Drop in audio files, get drum machine banks          |
| [MIDI controllers](docs/midi.md)           | Knobs as live values, keys as an instrument          |
| [The display](docs/display.md)             | Timeline, transport, loops, meters, spatial view     |
| [The CLI](docs/cli.md)                     | Every command, environment variables, helper exports |
| [Contributing](docs/contributing.md)       | Repo layout, internals, running from source          |

## Why isn't there a web version?

D-Studio doesn't make the sound itself. It conducts SuperCollider, a
professional audio engine that runs on your computer. Our synths, mastering
chain, spring reverb and 3D placement are all SuperCollider code. A browser has
a different audio engine, so a web version would mean rebuilding every one of
them, and it wouldn't sound the same. D-Studio also works on your own files:
you save, and the music changes while it plays.

The browser is already part of it: `npm run display` shows the timeline and
spatial view there. It just doesn't play sound.

If you want to write music as code in a browser tab, try
[Strudel](https://strudel.cc). D-Studio uses Strudel's pattern language, so what
you learn there works here too.

## Status

Early, but public and usable. `@d-studio-labs/core` and `@d-studio-labs/synths`
are published to GitHub Packages. `examples/playground` is a real project that
depends on them, and the best place to see the intended shape.

## License

[AGPL-3.0-or-later](LICENSE)
