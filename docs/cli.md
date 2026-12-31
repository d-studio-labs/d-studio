# The CLI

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

In a terminal, `dirt`, `play` and `export` keep a live status line at the bottom and take single keys:

| Command  | Keys                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| `dirt`   | `r` restart · `l` raw sclang log on/off · `q` quit (full log in `.d-studio/dirt.log`)                                |
| `export` | `q` cancel (stops the recording, writes nothing)                                                                     |
| `play`   | `space` pause/play · `←`/`→` previous/next bar · `0` first bar · `l` loop on/off · `v` every cycle on/off · `q` quit |

Without a terminal, or with `CI` set, they print plain lines. `NO_COLOR` drops the colors.

`d-studio play`/`check` with no track named use `tracks/.default` (one line,
a track's folder name) if the project has one, else whichever track folder
sorts first alphabetically.

Each one needs SuperDirt running (`d-studio dirt`, see [Getting started](getting-started.md)) except `check`,
which needs nothing but Node.

## Environment

| Variable             | Default                                                 | What                                                                                                             |
| -------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `DIRT_LATENCY`       | `0.4`                                                   | seconds events go out ahead                                                                                      |
| `DIRT_PORT`          | `57120`                                                 | where the engine sends OSC                                                                                       |
| `DIRT_SPACE`         | `binaural`                                              | `binaural`, `stereo` or `off`                                                                                    |
| `SCLANG`             | `/Applications/SuperCollider.app/Contents/MacOS/sclang` | where sclang lives                                                                                               |
| `STUDIO_URL`         | `http://localhost:5173`                                 | where `d-studio display`'s dev server runs; the engine posts its clock there                                     |
| `DSTUDIO_FIELD_PORT` | `57130`                                                 | UDP port the dirt side sends the spatial view's field and the master meter to, and `d-studio display` listens on |

## `@d-studio-labs/core`'s exports

| Subpath                        | What                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `@d-studio-labs/core/mod`      | `drift` (perlin), `sweep` (sine), `ramp`, `gate`                                                                          |
| `@d-studio-labs/core/arrange`  | `arrangement(bars)` → `during(…ranges)`, `env(…points)`, `fadeIn`/`fadeOut`                                               |
| `@d-studio-labs/core/fx`       | echo times, `evolvingFilter`, `dubSpace`, `dubChord`, delay, spring & `roomtype` params                                   |
| `@d-studio-labs/core/drums`    | `heartbeat(root)` — a dark kick tuned to the track's root                                                                 |
| `@d-studio-labs/core/space`    | ambisonic params: `space`, `sphere`, `width`, `roll`, `azim`, `spin`, `elev`, `glide`                                     |
| `@d-studio-labs/core/machines` | controls of the `dsid`, `dfm` and `dvox` synths: `wave`, `osc2mode`, `osc2freq`, `fmfb`, `tone`, `vox1`, `vox2`, `breath` |
| `@d-studio-labs/core/master`   | `master(n)`, `eqlow`/`eqmid`/`eqhigh`, `mhpf`, `mlpf`, `mres` — the console                                               |
| `@d-studio-labs/core/midi`     | `midi(part)`, `cc(n)`, `knob(i)`, `around(i, low, high)`, `controls(parts, map)`                                          |

A track is a folder with an `index.js` exporting `BPM`, optional `BARS`, optional `KEY`
(a label for the display, e.g. `'D min'`), and `parts` (each key one part: a row in the timeline). Saving any file a track imports hot-swaps the
pattern while `d-studio play` runs. See `examples/playground/tracks/velvet/index.js`.
