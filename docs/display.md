# The display

`npm run display` shows what `npm run play` is doing, in the browser. It has two tabs: the timeline and the spatial view.

## The timeline view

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

## The spatial view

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
