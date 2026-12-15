// EQ. Loaded by startup.scd after drive.scd.
//
// Four bands on the whole orbit — the dry sound, the echoes, the springs and the
// room — so a .eq* chained on the final composition shapes everything you hear.
// Per event, on the orbit like drive: the gain is the knob (dB, 0 = flat), the
// frequency and the width are optional.
//   .eqlow(3)        low shelf: the body, boost or cut       .eqlowfreq(120)
//   .eqmud(-4)       peak: the mud, usually a cut            .eqmudfreq(250)   .eqmudq(1)
//   .eqmid(2)        peak: the middle, presence or scoop     .eqmidfreq(1000)  .eqmidq(1)
//   .eqair(2)        high shelf: the top end                 .eqairfreq(8000)
// Like room, an orbit keeps the last value it was sent. A value is smoothed over
// 0.1 s, so a moving .eq* doesn't zipper (a continuous signal is still read once
// per event: .seg(16) it to hear it move).
//
// Where it sits: the last stage of the orbit, just before the duck. The biquads are
// linear, so the same EQ on every orbit is the same as one EQ on the sum, ahead of
// the master's glue and limiter. A flat EQ (all gains 0) leaves the sound unchanged.
(
var dirt = ~dirt, n = ~dirt.numChannels;

SynthDef("dirt_eq" ++ n, { |dryBus, effectBus, gate = 1,
	eqlow = 0, eqlowfreq = 120,
	eqmud = 0, eqmudfreq = 250, eqmudq = 1,
	eqmid = 0, eqmidfreq = 1000, eqmidq = 1,
	eqair = 0, eqairfreq = 8000|
	var lag = 0.1;
	var lowDb = eqlow.clip(-24, 24).lag(lag), lowF = eqlowfreq.clip(20, 2000).lag(lag);
	var mudDb = eqmud.clip(-24, 24).lag(lag), mudF = eqmudfreq.clip(20, 20000).lag(lag);
	var mudRq = (1 / eqmudq.clip(0.1, 20)).lag(lag);
	var midDb = eqmid.clip(-24, 24).lag(lag), midF = eqmidfreq.clip(20, 20000).lag(lag);
	var midRq = (1 / eqmidq.clip(0.1, 20)).lag(lag);
	var airDb = eqair.clip(-24, 24).lag(lag), airF = eqairfreq.clip(1000, 20000).lag(lag);
	var dry = In.ar(dryBus, n), effect = In.ar(effectBus, n);
	// the same four bands on both buses; a band with 0 dB is unity
	var shape = { |in|
		var sig = BLowShelf.ar(in, lowF, 1, lowDb);
		sig = BPeakEQ.ar(sig, mudF, mudRq, mudDb);
		sig = BPeakEQ.ar(sig, midF, midRq, midDb);
		sig = BHiShelf.ar(sig, airF, 1, airDb);
		// a biquad gone unstable (a frequency near 0) mutes instead of blasting
		sig * BinaryOpUGen('==', CheckBadValues.kr(sig, 0, 0), 0)
	};
	dry = shape.(dry);
	effect = shape.(effect);
	EnvGen.kr(Env.asr(0, 1, 0.01), gate, doneAction: 2);
	// sleep when nothing's coming through, like SuperDirt's room
	DirtPause.ar(dry + effect, graceTime: 4);
	ReplaceOut.ar(dryBus, dry);
	ReplaceOut.ar(effectBus, effect);
}).add;

// into every orbit's chain just before the duck, then rebuild the chain (setting
// outBus rebuilds it). As in drive.scd, free the old synths first so only one
// generation is ever alive.
dirt.server.sync;
dirt.orbits.do { |orbit| orbit.globalEffects.do { |x| x.synth !? { |s| s.free } } };
dirt.server.sync;
dirt.orbits.do { |orbit|
	var fx = orbit.globalEffects.reject { |x| x.name == \dirt_eq };
	var at = fx.detectIndex { |x| x.name == \dirt_duck } ?? { fx.size };
	orbit.globalEffects = fx.insert(at, GlobalDirtEffect(\dirt_eq, [
		\eqlow, \eqlowfreq, \eqmud, \eqmudfreq, \eqmudq, \eqmid, \eqmidfreq, \eqmidq, \eqair, \eqairfreq
	]));
	orbit.outBus = orbit.outBus;
};

"EQ: .eqlow .eqmud .eqmid .eqair (+ freq, q)".postln;
)
