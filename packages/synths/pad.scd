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
// drive soft-clips (tanh) the signal after the filter: it puts harmonics back above the
// cutoff, which a low-pass alone leaves out (0 = off, the default; 1.5 is subtle, 3-6 is vivid).
// The clip also widens the highs. It compresses the peaks, so the pad gets quieter as drive
// goes up (measured on a Dm9 chord: -2, -5, -9 dB at 1.5, 3, 6): raise gain to match.
(
SynthDef(\dstudiopad, { |out, sustain = 1, pan, freq = 440, speed = 1, accelerate = 0, detune = 0.15, spread = 0, drive = 0|
	var env = EnvGen.ar(Env.linen(0.05, 0.9, 0.05, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var wobble = LFNoise2.kr(0.3 ! 4).range(-0.08, 0.08);
	var voices = Saw.ar(f * ([-1, -0.33, 0.33, 1] * detune + wobble).midiratio) * 0.25;
	var cutoff = (f * 6).clip(200, 8000);
	var mono = LPF.ar(Mix(voices), cutoff);
	// sqrt(2) makes the spread pad as loud as the mono one (measured: the same level at spread 0.7 and 1)
	var wide = LPF.ar(Splay.ar(voices, spread, 2.sqrt, 0, false), cutoff);
	// pre-gain 4/sqrt(2): the level the tanh was tuned at (it is divided back out, so drive only adds harmonics)
	var pre = 4 / 2.sqrt * drive.max(0.001);
	var sat = { |sig| Select.ar(drive > 0, [sig, (sig * pre).tanh / pre]) };
	Out.ar(out, Select.ar(spread > 0, [
		DirtPan.ar(sat.(mono), ~dirt.numChannels, pan, env),
		DirtPan.ar(sat.(wide), ~dirt.numChannels, pan, env)
	]));
}).add;
)
