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
