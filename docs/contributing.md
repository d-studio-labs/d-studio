# Contributing

How the repo is organised, for people working on D-Studio itself.

## Packages

```
packages/
  core/        @d-studio-labs/core — engine, lib, superdirt (see Layout)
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

## Layout

```
packages/core/
  engine/       the runtime: scheduling, MIDI in, OSC out, export, the CLI (cli.mjs)
  lib/          composition helpers tracks import (see the exports table in cli.md)
  superdirt/    startup, master (console, glue/tape/limiter), space (ATK), spring, reverb (NHHall), midi, record
  display/      the browser display (`d-studio display`), see "The display (internals)" below
packages/synths/
  d-modules.scd the shared filter-envelope SynthDef, loaded by core's startup.scd
  d-studio.scd  the base synths (dsaw, dpad, dchord, dkick, ...), loaded for every project
  pad.scd       dstudiopad
packages/create/
  create.sh     the scaffolder (see getting-started.md)
  sync.sh       copies tracks/{hello,velvet} from
                examples/playground (source of truth) into templates/project/ —
                run after editing a track there, before testing/publishing
  templates/project/   what it copies — a full standalone project, own package.json
```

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

## The display (internals)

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

## Try it from this repo: `examples/playground`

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
under [The CLI](cli.md), scoped to this one project):

```sh
npm run check                     # parses every part, prints events — no audio needed
npm run export -- velvet          # renders to exports/velvet.wav
npm run test -- velvet --from 32  # flags any part that's effectively silent
npm run display                   # timeline and spatial views in the browser; keys 1 timeline, 2 spatial (the sphere)
```

## Maintaining the scaffolder template

**Maintaining the template:** `tracks/hello/` and `tracks/velvet/` in the
template are hand-copies of the same files in
`examples/playground` (the source of truth for both). Edit a track in
`examples/playground`, then run `packages/create/sync.sh` from the repo
root to copy those changes into the template before publishing — it leaves
template-only files (`tracks/velvet/README.md`, the template's own
`package.json`/`LICENSE`) alone, and doesn't delete anything, so check `git
status` after if you removed a file on the playground side.
