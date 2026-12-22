// pad-air: the same Dm9 chord through dstudiopad's spread-0.7 body, with energy added after the
// filter (tanh soft clip, high shelf), offline (NRT), one wav per variant. Only the post-filter stage differs.
// Run: sclang bench/pad-air.scd <outDir>
(
var outDir = thisProcess.argv[0] ? "/tmp/pad-air";
var chord = [174.614, 220, 261.626, 329.628];
var dur = 6;
// [drive, shelf dB]: 0 drive = no saturation, 0 dB = no shelf
var variants = (base: [0, 0], tanh15: [1.5, 0], tanh3: [3, 0], tanh6: [6, 0], shelf4: [0, 4], tanh3shelf4: [3, 4]);
var def = SynthDef(\padair, { |out, sustain = 6, freq = 440, detune = 0.15, drive = 0, shelf = 0|
	var env = EnvGen.ar(Env.linen(0.05, 0.9, 0.05, 1, -3), timeScale: sustain, doneAction: 2);
	var wobble, voices, sound, cutoff, wet;
	RandSeed.ir(1, 1234);
	wobble = LFNoise2.kr(0.3 ! 4).range(-0.08, 0.08);
	voices = Saw.ar(freq * ([-1, -0.33, 0.33, 1] * detune + wobble).midiratio) * 0.25;
	sound = Splay.ar(voices, 0.7, 1, 0, false) * 4;
	cutoff = (freq * 6).clip(200, 8000);
	wet = LPF.ar(sound, cutoff);
	// drive 0 passes the filtered signal through untouched; otherwise a tanh at the same small-signal gain
	wet = Select.ar(drive > 0, [wet, (wet * drive).tanh / drive.tanh]) * 0.25;
	wet = BHiShelf.ar(wet, 3500, 1, shelf);
	Out.ar(out, wet * env);
}).asBytes;
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
fork {
	var done = Condition.new;
	variants.keysValuesDo { |name, v|
		var events = [[0.0, [\d_recv, def]]] ++ chord.collect { |f|
			[0.0, [\s_new, \padair, -1, 0, 0, \freq, f, \sustain, dur, \drive, v[0], \shelf, v[1]]]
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
