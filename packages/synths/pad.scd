// dstudiopad: a warm detuned-saw unison pad.
// Four saws spread around the root, their detune drifting slowly and
// smoothly (LFNoise2, not a periodic LFO) — organic motion with no regular
// pulse to it, unlike sc3-plugins' super* synths (their built-in LFOs are
// what read as "EBM"/stuttering when used for a sustained pad). Brightness
// scales with pitch (a low-passed sum of 4 saws gets harsh up high
// otherwise). sustain is in seconds, same as every SuperDirt synth: the
// whole envelope's length, not a 0-1 fraction.
// spread 0-1 puts each of the four voices at its own place in the stereo field
// instead of summing them to one point (0 = the plain mono pad, the default).
// No drive parameter on purpose: .drive is the per-orbit soft-clip send (superdirt/drive.scd),
// and a synth argument of the same name would be set by the same .drive(x), clipping twice.
(
SynthDef(\dstudiopad, { |out, sustain = 1, pan, freq = 440, speed = 1, accelerate = 0, detune = 0.15, spread = 0|
	var env = EnvGen.ar(Env.linen(0.05, 0.9, 0.05, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var wobble = LFNoise2.kr(0.3 ! 4).range(-0.08, 0.08);
	var voices = Saw.ar(f * ([-1, -0.33, 0.33, 1] * detune + wobble).midiratio) * 0.25;
	var cutoff = (f * 6).clip(200, 8000);
	var mono = LPF.ar(Mix(voices), cutoff);
	// sqrt(2) makes the spread pad as loud as the mono one (measured: the same level at spread 0.7 and 1)
	var wide = LPF.ar(Splay.ar(voices, spread, 2.sqrt, 0, false), cutoff);
	Out.ar(out, Select.ar(spread > 0, [
		DirtPan.ar(mono, ~dirt.numChannels, pan, env),
		DirtPan.ar(wide, ~dirt.numChannels, pan, env)
	]));
}).add;
)
