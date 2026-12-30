// reverb-cpu: what SuperDirt's stock `room` reverb and NHHall cost in a running scsynth, with one instance per
// orbit (16), noise going in, then the tails decaying to silence. NHHall's help warns of a denormal-number bug
// that spikes the CPU on ARM: it would show as the CPU rising, or not falling, as a tail dies away.
// avgCPU after 3 s of noise, then 3 s windows starting 2, 12, 25 and 45 s after the noise stops. Raw: no
// DirtPause, so this is the worst case (SuperDirt pauses an idle orbit's effects).
// Run: sclang bench/reverb-cpu.scd      (own scsynth on port 57199: it doesn't touch a running SuperDirt)
(
var nInst = 16, targets = [2, 12, 25, 45];
var base = 100, sink = 900;   // private buses: the sources', and where the reverbs write (nothing reads it)
// the same two reverbs as reverb-ab.scd
var defs = (
	stockverb: { |in = 100, out = 900, room = 0.6, size = 0.8|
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
	},
	nhverb: { |in = 100, out = 900, rt60 = 1.5|
		Out.ar(out, NHHall.ar(In.ar(in, 2), rt60));
	}
);
var variants = [
	[\empty, nil, []],
	[\stock_s80, \stockverb, [\size, 0.8]],
	[\stock_s95, \stockverb, [\size, 0.95]],
	[\nh_rt15, \nhverb, [\rt60, 1.5]],
	[\nh_rt30, \nhverb, [\rt60, 3]],
	[\nh_rt60, \nhverb, [\rt60, 6]]
];
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
s = Server(\bench, NetAddr("127.0.0.1", 57199));
Server.default = s;
s.options.numOutputBusChannels = 2;
s.options.numInputBusChannels = 0;
s.waitForBoot {
	var sample = { |secs| var l = List.new; (secs * 4).do { l.add(s.avgCPU); 0.25.wait }; l.mean };
	var rows = List.new;
	SynthDef(\src, { |gate = 1|
		var env = EnvGen.kr(Env.asr(0.01, 1, 0.01), gate, doneAction: 2);
		nInst.do { |i| Out.ar(base + (2 * i), PinkNoise.ar(0.2 ! 2) * env) };
	}).add;
	defs.keysValuesDo { |k, f| SynthDef(k, f).add };
	s.sync;
	variants.do { |v|
		var name = v[0], kind = v[1], args = v[2], vs, src, act, tails = List.new, t0;
		if (kind.notNil) {
			vs = nInst.collect { |i| Synth.tail(s.defaultGroup, kind, [\in, base + (2 * i), \out, sink] ++ args) };
			src = Synth.head(s.defaultGroup, \src);
		};
		2.wait;
		act = sample.(3);
		if (kind.notNil) {
			src.set(\gate, 0);
			t0 = SystemClock.seconds;
			targets.do { |t| (t - (SystemClock.seconds - t0)).max(0).wait; tails.add(sample.(3)) };
			vs.do(_.free);
		} {
			tails = targets.collect { act };
		};
		rows.add([name, act, tails]);
		"% active % | tail at %: %".format(name.asString.padRight(10), act.round(0.01), targets, tails.collect(_.round(0.01))).postln;
		1.wait;
	};
	"\n== reverb-cpu: avgCPU percent, % instances (one run)".format(nInst).postln;
	rows.do { |r| "%  active %  | tail 2s % 12s % 25s % 45s %".format(r[0].asString.padRight(10), r[1].round(0.01), r[2][0].round(0.01), r[2][1].round(0.01), r[2][2].round(0.01), r[2][3].round(0.01)).postln };
	s.quit;
	0.exit;
};
)
