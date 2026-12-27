# D-Studio

[![CI](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/d-studio-labs/d-studio/actions/workflows/ci.yml)

**Music as code: a whole song in plain JavaScript.**

Patterns, arrangement, automation and 3D placement are ordinary functions and
files. You can read them, reuse them, diff them and keep them in git, instead of
hiding them in a project file only one app can open. SuperCollider plays the
result, and saving a file changes the music while it plays.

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

Save a file and the timeline updates while the music keeps playing. Here the
bass is cut short at bar 40, then put back:

![Saving bass.js changes the timeline live, with no restart](docs/images/hot-swap.gif)

## What you get

- **Songs as source code.** A track is a folder of JavaScript. Share a motif as a
  function, review a mix change as a diff, branch an arrangement like any repo.
- **Live coding with a steady clock.** Edit any file a track imports, save, and
  the running pattern is replaced. Nothing restarts.
- **Real synthesis.** Your sounds are [SuperCollider](https://supercollider.github.io/)
  synths and samples, through a built-in master chain (EQ, glue, tape, limiter).
- **A song-level view.** The timeline shows every part and the whole arrangement.
  Loop a section, scrub, zoom, watch level meters and loudness.
- **3D sound.** Place parts around the listener (`.pan`, `.sphere`, `.azim`,
  `.elev`) and see the mix in the spatial view.
- **Hands on.** Play parts from a MIDI keyboard and turn knobs into live values.
- **Export and check.** Render a track to WAV, or flag any part that is silent.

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
