// field-cpu: what the spatial field analyser (space.scd's dstudio_field) costs in scsynth, by part.
// 16 orbits of 6 channels, noise on the active ones, zeros on the idle ones; avgCPU after a settle.
// Run: sclang bench/field-cpu.scd
(
var nOrb = 16, secs = 4;
var pairs = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 1], [1, 2], [1, 3], [2, 2], [2, 3], [3, 3]];
// opts: orbits (analysed), stats, bands (\orig, \two, \one, nil), send
var field = { |base, o|
	var x = In.ar(base + (o * 6), 6);
	x[0..3] + FoaPanB.ar(x[4], pi / 4, 0) + FoaPanB.ar(x[5], pi.neg / 4, 0)
};
var variants = [
	[\empty,            (orbits: 0, stats: nil, bands: nil, send: false)],
	[\stats_lag,        (orbits: 16, stats: \lag, bands: nil, send: false)],
	[\stats_onepole,    (orbits: 16, stats: \onepole, bands: nil, send: false)],
	[\bands_current,    (orbits: 16, stats: nil, bands: \orig, send: false)],
	[\bands_4biquads,   (orbits: 16, stats: nil, bands: \four, send: false)],
	[\bands_3biquads,   (orbits: 16, stats: nil, bands: \three, send: false)],
	[\full_current,     (orbits: 16, stats: \lag, bands: \orig, send: true)],
	[\full_3biquads,    (orbits: 16, stats: \lag, bands: \three, send: true)],
	[\current_4_of_16,  (orbits: 4, stats: \lag, bands: \orig, send: true)],
	[\three_4_of_16,    (orbits: 4, stats: \lag, bands: \three, send: true)]
];
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
s = Server(\bench, NetAddr("127.0.0.1", 57199));
Server.default = s;
s.options.numOutputBusChannels = 2;
s.options.numAudioBusChannels = 1024;
s.options.numWireBufs = 256;
s.waitForBoot {
	var bus = Bus.audio(s, 6 * nOrb);
	var res = ();
	// the sources: noise on the first 4 orbits, silence elsewhere
	SynthDef(\src, { |base|
		nOrb.do { |o|
			var on = (o < 4);
			Out.ar(base + (o * 6), if (on) { PinkNoise.ar(0.2 ! 6) } { DC.ar(0 ! 6) });
		}
	}).add;
	s.sync;
	Synth(\src, [base: bus.index]);
	3.do { |round| variants.do { |v|
		var name = v[0], opt = v[1], samples = List.new;
		SynthDef(\fieldbench, { |base|
			var fields = opt.orbits.collect { |o| field.(base, o) };
			var stats = switch (opt.stats,
				\mul, { fields.collect { |f| pairs.collect { |p| A2K.kr(f[p[0]] * f[p[1]]) } }.flatten },
				\lag, { fields.collect { |f| pairs.collect { |p| A2K.kr(Lag.ar(f[p[0]] * f[p[1]], 0.02)) } }.flatten },
				// decimate first: sample each channel once a block, multiply and smooth at control rate
				\onepole, { var c = exp(log(0.001) / (0.02 * s.sampleRate)); fields.collect { |f| pairs.collect { |p| A2K.kr(OnePole.ar(f[p[0]] * f[p[1]], c)) } }.flatten },
				\kr, { fields.collect { |f| var k = f[0..3].collect { |c| A2K.kr(c) }; pairs.collect { |p| Lag.kr(k[p[0]] * k[p[1]], 0.02) } }.flatten },
				{ [] });
			var bands = switch (opt.bands,
				\filt, { fields.collect { |f|
					[LPF.ar(LPF.ar(f[0], 200), 200), LPF.ar(LPF.ar(HPF.ar(HPF.ar(f[0], 200), 200), 2000), 2000), HPF.ar(HPF.ar(f[0], 2000), 2000)].collect { |b| A2K.kr(b) }
				}.flatten },
				\orig, { fields.collect { |f|
					var lo = LPF.ar(LPF.ar(f[0], 200), 200);
					var hi = HPF.ar(HPF.ar(f[0], 2000), 2000);
					var mid = LPF.ar(LPF.ar(HPF.ar(HPF.ar(f[0], 200), 200), 2000), 2000);
					[lo, mid, hi].collect { |b| A2K.kr(LagUD.ar(b * b, 0.01, 0.15)) }
				}.flatten },
				\four, { fields.collect { |f|
					var lo = LPF.ar(f[0], 200);
					var hi = HPF.ar(f[0], 2000);
					var mid = LPF.ar(HPF.ar(f[0], 200), 2000);
					[lo, mid, hi].collect { |b| A2K.kr(LagUD.ar(b * b, 0.01, 0.15)) }
				}.flatten },
				\three, { fields.collect { |f|
					// one biquad each; the mid band a wide band-pass (rq = bandwidth / centre = 2.8) at the geometric centre
					var lo = LPF.ar(f[0], 200);
					var hi = HPF.ar(f[0], 2000);
					var mid = BPF.ar(f[0], 632, 2.8);
					[lo, mid, hi].collect { |b| A2K.kr(LagUD.ar(b * b, 0.01, 0.15)) }
				}.flatten },
				\one, { fields.collect { |f|
					// one biquad each, then the power at control rate (a block, 64 samples, is 750 Hz: enough for a 200 Hz band's envelope)
					var lo = A2K.kr(LPF.ar(f[0], 200));
					var hi = A2K.kr(HPF.ar(f[0], 2000));
					var mid = A2K.kr(BPF.ar(f[0], 632, 0.3));
					[lo, mid, hi].collect { |b| LagUD.kr(b * b, 0.01, 0.15) }
				}.flatten },
				{ [] });
			var all = stats ++ bands;
			if (all.size == 0) { all = fields.collect { |f| A2K.kr(f[0]) } };
			if (all.size == 0) { all = [0] };
			// unconnected UGens are pruned, so without a send the results go to a control bus
			if (opt.send) { SendReply.kr(Impulse.kr(60), '/bench', all) } { Out.kr(0, all) };
			Silent.ar;
		}).add;
		s.sync;
		x = Synth.after(s.defaultGroup, \fieldbench, [base: bus.index]);
		2.wait;
		(secs * 4).do { samples.add(s.avgCPU); 0.25.wait };
		res[name] = (res[name] ? List.new).add(samples.mean);
		x.free;
		0.5.wait;
	}; };
	"\n== field-cpu: avgCPU %, mean of % samples".format("percent", secs * 4).postln;
	variants.do { |v| var r = res[v[0]].sort; "%  median %  (rounds %)".format(v[0].asString.padRight(20), r[1].round(0.01), r.round(0.01)).postln };
	0.exit;
};
)
