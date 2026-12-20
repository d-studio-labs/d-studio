// A/B test: dsawx is dsaw plus the "polish" tricks, one switch per trick so each can
// be heard alone. All 0 = dsaw's sound but in stereo. Core UGens only.
//   stereo  0 five saws mixed to mono (as dsaw) … 1 spread left to right (Splay)
//   sat     saturation before the .lpf: it bites harder as the filter closes
//   snap    pitch click on the attack, in semitones, ~20 ms (try 0.3-0.8)
//   noise   level of a breath of band-passed pink noise under the saws (try 0.02)
//   shelf    high-shelf boost at 4 kHz in dB (try 3-4): the sheen back after saturation
// Output level is kept equal to dsaw's whatever sat does, so A/B is not about loudness.
(
var n = ~dirt.numChannels;

SynthDef(\dsawx, { |out, sustain = 1, pan, freq = 440, speed = 1, accelerate = 0, detune = 0.2,
	stereo = 1, sat = 0, snap = 0, noise = 0, shelf = 0|
	var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var click = EnvGen.kr(Env.perc(0.001, 0.02, curve: -4)) * snap;
	var saws = Saw.ar(f * click.midiratio * ([-1, -0.5, 0, 0.5, 1] * detune).midiratio);
	var mono = Mix(saws) ! 2;
	var wide = Splay.ar(saws, spread: 0.8);
	var sound = XFade2.ar(mono, wide, stereo.clip(0, 1) * 2 - 1) * 0.2;
	var k = 1 + (sat * 6);
	sound = sound + (BPF.ar(PinkNoise.ar, (f * 4).clip(200, 8000), 0.5) * noise ! 2);
	// unity gain for small signals, peaks rounded off; sat 0 is the dry sound
	sound = XFade2.ar(sound, topEnvironment[\dstudioTanh].(sound * k * 5) / (k * 5), sat.clip(0, 1) * 2 - 1);
	sound = BHiShelf.ar(sound, 4000, 1, shelf);
	Out.ar(out, DirtPan.ar(sound, ~dirt.numChannels, pan, env));
}).add;

// dpadx: dpad (four saws, slow ensemble wobble, low-pass at 6x the note) with the same
// polish switches as dsawx, plus the filter swapped inside the synth:
//   stereo  sat  noise  shelf   as dsawx
//   ladder  0 dpad's LPF (12 dB, linear) … 1 MoogFF (24 dB ladder, driven into it)
//   ladderq ladder resonance 0 … 1
SynthDef(\dpadx, { |out, sustain = 1, pan, freq = 440, speed = 1, accelerate = 0, detune = 0.15,
	stereo = 1, sat = 0, noise = 0, shelf = 0, ladder = 0, ladderq = 0.2|
	var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var wobble = LFNoise2.kr(0.3 ! 4).range(-0.08, 0.08);
	var saws = Saw.ar(f * ([-1, -0.33, 0.33, 1] * detune + wobble).midiratio);
	var mono = Mix(saws) ! 2;
	var wide = Splay.ar(saws, spread: 0.8);
	var sound = XFade2.ar(mono, wide, stereo.clip(0, 1) * 2 - 1) * 0.25;
	var k = 1 + (sat * 6);
	var cut = (f * 6).clip(200, 8000);
	sound = sound + (BPF.ar(PinkNoise.ar, (f * 4).clip(200, 8000), 0.5) * noise ! 2);
	sound = XFade2.ar(sound, topEnvironment[\dstudioTanh].(sound * k * 5) / (k * 5), sat.clip(0, 1) * 2 - 1);
	sound = XFade2.ar(
		LPF.ar(sound, cut),
		MoogFF.ar(topEnvironment[\dstudioTanh].(sound * 3), cut, ladderq.clip(0, 1) * 3.6) * 1.2,
		ladder.clip(0, 1) * 2 - 1);
	sound = BHiShelf.ar(sound, 4000, 1, shelf);
	Out.ar(out, DirtPan.ar(sound, ~dirt.numChannels, pan, env));
}).add;

// mlpf: a Moog-ladder low-pass module (MoogFF, core), to A/B against .lpf's plain RLPF.
// The input is driven into the ladder (the saturation hardware filters have), the
// resonance leaves the body in place, and the envelope is .lpenv's (octaves up, then back).
//   .mlpf(500)      cutoff in Hz: switches the module on (and .lpf off: don't chain both)
//   .mlpq(0.3)      resonance 0 … 1 (≈1 self-oscillates)    .mlpdrive(2)  input gain into the ladder
//   .mlpenv(3)      octaves opened on the attack            .mlpdecay(0.15)  seconds to close
SynthDef("dirt_mlpf" ++ n, { |out, cutoff = 440, resonance = 0.2, mlpdrive = 1, mlpenv = 0, mlpdecay = 0.14|
	var sig = In.ar(out, n);
	var octaves = EnvGen.kr(Env([0, mlpenv, 0], [0.005, mlpdecay.max(0.001)]));
	var freq = (cutoff.abs.clip(20, 20000) * (2 ** octaves)).clip(20, SampleRate.ir * 0.4);
	// MoogFF loses low end as the resonance rises (it's a ladder): the 1.5 puts some back
	sig = MoogFF.ar(topEnvironment[\dstudioTanh].(sig * mlpdrive.max(0.1)), freq, resonance.clip(0, 1) * 3.6) * 1.5;
	// the driven signal is louder: bring it back by half the drive, in amplitude
	ReplaceOut.ar(out, sig / mlpdrive.max(1).sqrt)
}, [\ir, \kr, \kr, \kr, \ir, \ir]).add;

~dirt.addModule('mlpf', { |dirtEvent|
	dirtEvent.sendSynth("dirt_mlpf" ++ ~numChannels, [
		cutoff: ~mlpf, resonance: ~mlpq ? 0.2, mlpdrive: ~mlpdrive ? 1,
		mlpenv: ~mlpenv ? 0, mlpdecay: ~mlpdecay ? 0.14, out: ~out
	])
}, { ~mlpf.notNil });
~dirt.orderModules([\sound, \mlpf]);
)
