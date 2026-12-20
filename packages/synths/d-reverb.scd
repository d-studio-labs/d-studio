// d-studio reverb: replaces SuperDirt's dirt_reverb under the same controls
// (.room .size .dry), so every track picks it up without a change.
//
// SuperDirt's own is a mono-summed allpass loop with a one-pole damper: no early
// reflections, no modulation, a narrow metallic tail. This is a stereo feedback delay
// network: the left and right input stay apart, two allpasses thicken them, eight
// delay lines of unrelated lengths feed each other through a Householder matrix,
// each line is low-passed (highs die before lows, as in a real room) and its length
// drifts a fraction of a millisecond (no metallic ringing). The left ear takes four
// of the lines, the right ear the other four: width comes from the network.
//   .room(0.4)   how much goes in (as before)
//   .size(0.8)   decay: RT60 0.1 s (0) … 7 s (1), exponential: the stock's decay at the
//                same .size (its size is a feedback depth; these are its measured RT60s)
//   .dry(0)      as before (1 = the reverb's own output muted)
// DIRT_REVERB=stock npm run dirt keeps SuperDirt's.
(
var n = ~dirt.numChannels;

if ("DIRT_REVERB".getenv != "stock") {
	SynthDef("dirt_reverb" ++ n, { |dryBus, effectBus, gate = 1, room = 0, size = 0.1, dry = 0|
		var lines = 8;
		var times = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0709, 0.0797] * 1.4;
		var rt60 = size.lag(0.02).clip(0, 1).linexp(0, 1, 0.1, 7);
		var gains = 10 ** (-3 * times / rt60);
		var damp = exp(-2pi * 8000 / SampleRate.ir);   // one-pole low-pass in every line
		var in = In.ar(dryBus, n).asArray;
		var left = in[0], right = in[1] ? in[0];
		var wet, fb, tapped, mix, mod;

		in = [left, right] * room.lag(LFNoise1.kr(1).range(0.01, 0.02));
		// 25 ms pre-delay keeps the dry sound clear of its own tail, then two allpasses thicken it
		in = DelayN.ar(in, 0.05, 0.025);
		2.do { |i| in = AllpassN.ar(in, 0.02, [0.0043, 0.0057] + (i * 0.0021), 0.1) };

		fb = LocalIn.ar(lines);
		// the input into the lines: left into the even ones, right into the odd ones
		tapped = fb + (lines.collect { |i| in[i % 2] } * 0.9);
		// each line drifts (rates unrelated, 0.4 ms deep); the loop's own block is taken off its length
		mod = times.collect { |t, i| SinOsc.kr(0.13 + (i * 0.041), i * 0.8) * 0.0004 };
		tapped = DelayC.ar(tapped, 0.2, (times + mod - ControlDur.ir).max(0.001));
		wet = tapped;
		// highs die before lows, then every line loses the same fraction per trip
		tapped = OnePole.ar(tapped, damp) * gains;
		// Householder matrix: x − (2/N)·Σx, the energy-preserving mix of all the lines into all
		tapped = tapped - (Mix(tapped) * (2 / lines));
		LocalOut.ar(LeakDC.ar(tapped));

		// the left ear takes lines 0 2 4 6, the right ear 1 3 5 7, signs alternating so they differ
		wet = [
			Mix(wet[[0, 2, 4, 6]] * [1, -1, 1, -1]),
			Mix(wet[[1, 3, 5, 7]] * [1, 1, -1, -1]),
		] * 0.5;
		wet = HPF.ar(wet, 90);
		wet = wet * (1 - dry).lag(LFNoise1.kr(1).range(0.01, 0.02));

		DirtPause.ar(wet, graceTime: 4);
		wet = wet * EnvGen.kr(Env.asr, gate, doneAction: 2);
		Out.ar(effectBus, wet.wrapExtend(n));
	}, [\ir, \ir]).add;
};

"REVERB: stereo FDN (.room .size .dry)".postln;
)
