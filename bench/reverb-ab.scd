// reverb-ab: SuperDirt's stock `room` reverb (dirt_reverb, copied from the SuperDirt quark) against NHHall
// (sc3-plugins NHUGens), offline (NRT). Per variant, three wet-only renders and one shared dry render:
//   <name>.ir_l   a 3 ms noise click hard left      } the impulse response: decay, ringing, stereo
//   <name>.ir_c   the same click in the centre      } (read by reverb-ab-measure.mjs)
//   <name>.mix    a left hit, a centre chord stab, a right hit: for listening
//   dry.mix       the same notes with no reverb
//   render-times.txt  wall-clock seconds each render took (NHHall's help warns of CPU spikes on ARM)
// Stock `size` is the feedback depth, not room size (SuperDirt's own comment); NHHall's rt60 is the
// decay to -60 dB. The sizes and times are chosen to bracket each other: the measure script pairs them
// by the decay it measures.
// Run: sclang bench/reverb-ab.scd <outDir>
(
var outDir = thisProcess.argv[0] ? "/tmp/reverb-ab";
var send = 4;   // private bus the sources feed and the reverbs read (no inputs, so 2+ are private)
var variants = [
	[\stock_s60, \stockverb, [\size, 0.6]],
	[\stock_s80, \stockverb, [\size, 0.8]],
	[\stock_s95, \stockverb, [\size, 0.95]],
	[\nh_rt08, \nhverb, [\rt60, 0.8]],
	[\nh_rt15, \nhverb, [\rt60, 1.5]],
	[\nh_rt30, \nhverb, [\rt60, 3]],
	[\nh_rt60, \nhverb, [\rt60, 6]]
];
var defs = (
	// dirt_reverb2 from SuperDirt/synths/core-synths-global.scd, minus the gate and DirtPause; seeded so a
	// render is repeatable. room = how much goes in
	stockverb: SynthDef(\stockverb, { |in = 4, out = 0, room = 0.6, size = 0.8|
		var numChannels = 2, input, loop, depth;
		RandSeed.ir(1, 1234);
		input = In.ar(in, numChannels).asArray.sum;
		input = input * room.lag(LFNoise1.kr(1).range(0.01, 0.02));
		4.do { input = AllpassN.ar(input, 0.03, { Rand(0.005, 0.02) }.dup(numChannels), 1) };
		depth = size.lag(0.02).linexp(0, 1, 0.01, 0.98);
		loop = LocalIn.ar(numChannels) * { depth + Rand(0, 0.05) }.dup(numChannels);
		loop = OnePole.ar(loop, 0.5);
		loop = AllpassN.ar(loop, 0.05, { Rand(0.01, 0.05) }.dup(numChannels), 2);
		loop = DelayN.ar(loop, 0.3, [0.19, 0.26] + { Rand(-0.003, 0.003) }.dup(2));
		loop = AllpassN.ar(loop, 0.05, { Rand(0.03, 0.15) }.dup(numChannels), 2);
		loop = loop + input;
		loop = LeakDC.ar(loop);
		LocalOut.ar(loop);
		Out.ar(out, loop);
	}).asBytes,
	// NHHall at its defaults (stereo 0.5, low/high decay ratios 0.5): stereo in, stereo out
	nhverb: SynthDef(\nhverb, { |in = 4, out = 0, rt60 = 1.5|
		Out.ar(out, NHHall.ar(In.ar(in, 2), rt60));
	}).asBytes
);
var sources = [
	SynthDef(\click, { |out = 0, send = 4, pan = 0|
		var snd = WhiteNoise.ar * EnvGen.ar(Env.perc(0.0005, 0.003), doneAction: 2);
		Out.ar(send, Pan2.ar(snd, pan));
	}).asBytes,
	// a short noise hit through a band-pass, and a chord stab (four saws, low-passed); dry to the
	// speakers and wet to the send, each by its own level
	SynthDef(\hit, { |out = 0, send = 4, pan = 0, dry = 1, wet = 1|
		var snd = BPF.ar(WhiteNoise.ar, 2000, 0.6) * EnvGen.ar(Env.perc(0.001, 0.06), doneAction: 2) * 2;
		snd = Pan2.ar(snd, pan);
		Out.ar(out, snd * dry);
		Out.ar(send, snd * wet);
	}).asBytes,
	SynthDef(\stab, { |out = 0, send = 4, pan = 0, dry = 1, wet = 1, freq = 220|
		var snd = Mix(Saw.ar(freq * [0.994, 1, 1.006])) * 0.2 * EnvGen.ar(Env.perc(0.005, 0.35), doneAction: 2);
		snd = Pan2.ar(LPF.ar(snd, 1500), pan);
		Out.ar(out, snd * dry);
		Out.ar(send, snd * wet);
	}).asBytes
];
var chord = [174.614, 220, 261.626, 329.628];
var notes = { |dry, wet|
	[[0.2, \hit, -0.8], [5.0, \hit, 0.8]].collect { |h|
		[h[0], [\s_new, \hit, -1, 0, 0, \pan, h[2], \dry, dry, \wet, wet]]
	} ++ chord.collect { |f|
		[2.5, [\s_new, \stab, -1, 0, 0, \pan, 0, \freq, f, \dry, dry, \wet, wet]]
	}
};
var opts = ServerOptions.new.numOutputBusChannels_(2).numInputBusChannels_(0).sampleRate_(48000);
var times = List.new;
var render = { |name, kind, setArgs, events, dur, done|
	var t0 = SystemClock.seconds;
	var all = [[0.0, [\d_recv, defs[kind]]]] ++ sources.collect { |d| [0.0, [\d_recv, d]] }
		++ [[0.0, [\s_new, kind, 1000, 1, 0] ++ setArgs]]
		++ events ++ [[dur, [\c_set, 0, 0]]];
	done.test = false;
	Score.recordNRT(all, outDir +/+ "score.osc", outDir +/+ "%.wav".format(name), options: opts,
		duration: dur, headerFormat: "WAV", sampleFormat: "int24",
		action: { times.add("% % s".format(name, (SystemClock.seconds - t0).round(0.01))); done.test = true; done.signal });
	done.wait;
};
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
File.mkdir(outDir);
fork {
	var done = Condition.new;
	var clickAt = { |pan| [[0.0, [\s_new, \click, -1, 0, 0, \pan, pan]]] };
	variants.do { |v|
		var name = v[0], kind = v[1], args = v[2];
		// the reverb must run after the sources (tail of group 0); sources go to its head
		render.(name ++ ".ir_l", kind, args, clickAt.(-1), 14.5, done);
		render.(name ++ ".ir_c", kind, args, clickAt.(0), 14.5, done);
		render.(name ++ ".mix", kind, args, notes.(0, 1), 16, done);
	};
	// the dry notes once, with no reverb node: stockverb at room 0 is silent, and sends nothing to speakers
	render.("dry.mix", \stockverb, [\room, 0], notes.(1, 0), 16, done);
	File.use(outDir +/+ "render-times.txt", "w", { |f| times.do { |l| f.write(l ++ "\n") } });
	times.do(_.postln);
	0.exit;
};
)
