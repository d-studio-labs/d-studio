# Getting started

You need macOS, Node.js, and [SuperCollider](https://supercollider.github.io/)
(`brew install --cask supercollider`, then open it once so Gatekeeper allows it).

Optional: **sc3-plugins** (extra SuperDirt UGens) and **ATK**
(`Quarks.install("atk-sc3")`) for the binaural spatial sound. Without ATK,
`DIRT_SPACE` falls back to `off`.

## 1. Get a GitHub token

The packages are published to GitHub Packages, not the public npm registry,
and GitHub Packages requires auth even to install a public package. Create a
token with the `read:packages` scope (https://github.com/settings/tokens) and
`export NPM_TOKEN=<it>`. The scaffolded project's `.npmrc` picks it up
automatically. You don't need to clone this repo.

## 2. Create a workspace

A workspace is a folder with a `package.json` that depends on
`@d-studio-labs/core`. The scaffolder creates it:

```sh
export NPM_TOKEN=<token with read:packages>   # once, see step 1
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

## What the scaffolder does

One command, nothing to clone first — just `curl`, `tar`, `sed` and `npm` on
your machine. Leave off `-s my-track` and it prompts for a name instead
(only when run from a terminal — a name is required in a non-interactive
context like CI).

What it does: downloads `packages/create/templates/project/` from this
repo's `main` branch, fills in the project name everywhere it appears, fills
in your git `user.name` and the current year into `LICENSE`, then runs `npm
install`. Refuses to run if a directory with that name already exists.

What you get: `my-track/` matching the [project shape](#project-shape) below —
ESLint/Prettier already wired up, an all-rights-reserved `LICENSE` to swap
out if you want something more permissive, and two starter tracks:
`tracks/hello/` (minimal, delete once you've got the hang of it) and
`tracks/velvet/` (a fuller, fully-arranged example — see its own README).
`tracks/.default` is set to `velvet`, so a bare `npm run play` plays that
one.

## Project shape

```
my-music/
  package.json       ← "@d-studio-labs/core" as a dependency
  tracks/.default      ← optional: one line, which track `play`/`check` default to
  tracks/<name>/      ← index.js (BPM, parts) + the parts' own files
  synths/*.scd        ← optional: your own SuperDirt synths, loaded after the engine's
  samples/            ← gitignored, from `d-studio samples`
  exports/            ← gitignored, from `d-studio export`
```

`examples/playground` in this repo is exactly this shape. Read it before writing
your own.

## Next

- [Write your own synth](synths.md)
- [Load your own samples](samples.md)
- [Play it with a MIDI controller](midi.md)
- [The display: timeline and spatial view](display.md)
- [Every command and exports](cli.md)
