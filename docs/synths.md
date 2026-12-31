# Your own synths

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
UGens only if it has to work without sc3-plugins. `packages/synths/d-studio.scd`
(the base collection every project gets, `@d-studio-labs/synths`) has working
examples. A synth of the same name in your project's `synths/` replaces the
base one.

## Naming

- **Synths:** `d` and one lowercase word for what the sound is, no separators (`dsaw`, `dpad`, `dchord`). A variant is a
  suffix on the family name (`dpadmain`, `dpadfm`). Keep the names of products and projects out of synth names, and credit
  them in the header comment.
- **Controls:** the same name as Strudel's own when the meaning is the same (`detune`, `spread`, `pw`, `pwrate`, `fm`,
  `fmh`, `voice`), so a pattern calls it with no setup. Never reuse a Strudel name for another meaning: `vowel` and
  `ring` are SuperDirt effects that work on any sound, and `mod` is pattern arithmetic. A new control is one lowercase
  word of 8 characters or fewer, registered with `createParam` in `packages/core/lib/`.
- **Defaults:** a new control on an existing synth defaults to off, so adding it changes no old track.
- **Units:** semitones for pitch offsets, Hz for frequencies, seconds for times, 0–1 for amounts.
- **Header:** each synth says what it is, each control with its range and default, and what isn't modelled.

## The machines

`packages/synths/machines.scd` holds voices after the machines of [MONO2K](https://github.com/InigoHernandez/mono2k)
(GPL-3.0), which models the Elektron Monomachine. They were written from MONO2K's source and checked against its own
renders (the same note, harmonic by harmonic: the oscillators, FM and the formant voice agree to within a few dB; the
exception is `fmfb`, whose feedback turns noisy sooner than the machine's).
Add `import '@d-studio-labs/core/machines'` to a track to get their controls.

| Synth  | After                   | Controls                                                                                    |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------- |
| `dsid` | the SID-6581 oscillator | `wave` (0 triangle, 1 saw, 2 pulse, 3 mix, 4 noise), `pw`, `pwrate`, `osc2mode`, `osc2freq` |
| `dfm`  | FM+STAT                 | `fm`, `fmh`, `fm2`, `fmh2`, `fmfb`, `fmdecay`, `tone`                                       |
| `dvox` | VO-6 formant voice      | `vox1`, `vox2`, `breath`                                                                    |

```js
import '@d-studio-labs/core/machines'
note('c2 c2 eb2 g1').s('dsid').wave(1).osc2mode(2).osc2freq(330) // saw, hard-synced
note('c4 eb4').s('dfm').fm(3).fmh(3.5).fmdecay(0.5) // a bell
note('c3').s('dvox').vox1('<0.9 0.1>').vox2('<0.4 0.95>') // vowels
```

`tracks/machines` in the playground plays all three. The header of `machines.scd` lists each control and what is simplified.
