// pad-splay: renders one Dm9 chord through dstudiopad's body with the four detuned
// voices spread across the stereo field (Splay), offline (NRT), one wav per variant.
// Only the spread differs; same detune-drift seed, same LPF, same notes.
// Run: sclang bench/pad-splay.scd <outDir>
(
var outDir = thisProcess.argv[0] ? "/tmp/pad-splay";
var chord = [174.614, 220, 261.626, 329.628]; // F3 A3 C4 E4, the Dm9 voicing velvet plays
var dur = 6;
var variants = (mono: 0, splay03: 0.3, splay07: 0.7, splay10: 1.0);
var def = SynthDef(\padsplay, { |out, sustain = 6, freq = 440, detune = 0.15, spread = 0|
	var env = EnvGen.ar(Env.linen(0.05, 0.9, 0.05, 1, -3), timeScale: sustain, doneAction: 2);
	var wobble, voices, sound, cutoff;
	RandSeed.ir(1, 1234);
	wobble = LFNoise2.kr(0.3 ! 4).range(-0.08, 0.08);
	voices = Saw.ar(freq * ([-1, -0.33, 0.33, 1] * detune + wobble).midiratio) * 0.25;
	// spread 0 is exactly the current synth: the sum of the voices, the same in both channels
	sound = Select.ar(spread > 0, [Mix(voices) ! 2, Splay.ar(voices, spread, 1, 0, false) * 4 ]);
	cutoff = (freq * 6).clip(200, 8000);
	// -12 dB under the synth's own level: the spread variants sum louder, and a clipped render is not a test
	Out.ar(out, LPF.ar(sound, cutoff) * env * 0.25);
}).asBytes;
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
fork {
	var done = Condition.new;
	variants.keysValuesDo { |name, spread|
		var events = [[0.0, [\d_recv, def]]] ++ chord.collect { |f|
			[0.0, [\s_new, \padsplay, -1, 0, 0, \freq, f, \sustain, dur, \spread, spread]]
		} ++ [[dur + 0.5, [\c_set, 0, 0]]];
		done.test = false;
		Score.recordNRT(events, outDir +/+ "score_%.osc".format(name), outDir +/+ "%.wav".format(name),
			options: ServerOptions.new.numOutputBusChannels_(2).sampleRate_(48000), duration: dur + 0.5, headerFormat: "WAV", sampleFormat: "int24",
			action: { done.test = true; done.signal });
		done.wait;
	};
	0.exit;
};
)
