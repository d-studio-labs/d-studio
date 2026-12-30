// A second room reverb, NHHall, beside SuperDirt's own. Loaded by startup.scd after spring.scd.
// Needs sc3-plugins (NHUGens); without it the file says so and does nothing.
//
// SuperDirt's room (dirt_reverb) is a feedback loop of short allpass filters; its tail rings at
// fixed pitches, which reads as metallic (bench/reverb-ab: ringing σ 4.3 dB against NHHall's 3.4
// at the same decay). NHHall is a stereo-in, stereo-out reverb built to avoid that. Per orbit:
//   .roomtype('nh')      this orbit's .room and .size drive NHHall
//   .roomtype('stock')   SuperDirt's room (the default, so nothing changes until you ask)
// .room is still how much goes in, .size still runs 0 … 1 (mapped onto NHHall's decay so the
// two sound as long as each other: size 0.6 ≈ 1.4 s, 0.8 ≈ 2 s, 0.95 ≈ 9 s, from the bench).
// The room is one effect per orbit, shared by every lane on it, so .roomtype is an orbit setting
// too. SuperDirt hands each effect what the event carries: an event without .room resets that
// effect's send to 0 (checked on a running orbit), so the last event decides which reverb is
// fed, and the other one stops being fed with it.
//
// How it's wired: NHHall is a second effect (dirt_nhreverb) right after the room, listening
// to nhroom / nhsize. An orbit-wide diversion (SuperDirt calls it at the start of every event,
// the keys from midi.scd included) moves a .roomtype('nh') event's room and size onto those
// names, so the stock room never hears them. An effect nothing is sent to sleeps and costs
// nothing; NHHall costs about 1.1 % of the CPU per awake orbit, the stock room about 0.3 %
// (bench/reverb-cpu.scd). The extra server memory it needs is set in startup.scd.
//
// Not carried over: the stock room's `dry` parameter.
(
var dirt = ~dirt, n = ~dirt.numChannels;

if (\NHHall.asClass.isNil) {
	"ROOM: stock only (NHHall isn't installed: sc3-plugins) · .roomtype is ignored".postln;
} {
	SynthDef("dirt_nhreverb" ++ n, { |dryBus, effectBus, gate = 1, nhroom = 0, nhsize = 0.5|
		// stereo in: a wide source stays wide (the stock room sums to mono first)
		var in = In.ar(dryBus, n).asArray;
		var snd, decay;
		in = if (n == 2) { in } { in.sum ! 2 };
		in = in * nhroom.lag(0.02);
		// seconds to −60 dB for each size, from the bench; NHHall runs about 15 % longer than its rt60
		decay = IEnvGen.kr(Env([0.2, 1.41, 2.0, 9.1, 15], [0.6, 0.2, 0.15, 0.05], \exp), nhsize.clip(0, 1).lag(0.05)) / 1.15;
		snd = NHHall.ar(in, decay);
		snd = snd * EnvGen.kr(Env.asr, gate, doneAction: 2);
		// sleep when nothing's coming through, like SuperDirt's room
		DirtPause.ar(snd, graceTime: 4);
		Out.ar(effectBus, if (n == 2) { snd } { (snd.sum * 0.5) ! n });
	}, [\ir, \ir]).add;

	dirt.server.sync;
	dirt.orbits.do { |orbit|
		var fx = orbit.globalEffects.reject { |x| x.name == \dirt_nhreverb };
		var at = fx.detectIndex { |x| x.name == \dirt_reverb } ?? { fx.size - 1 };
		var before = orbit.defaultParentEvent[\diversion];
		orbit.globalEffects = fx.insert(at + 1, GlobalDirtEffect(\dirt_nhreverb, [\nhroom, \nhsize]));
		orbit.defaultParentEvent[\diversion] = { |dirtEvent|
			if (~roomtype.asSymbol == \nh) {
				~room !? { ~nhroom = ~room; ~room = nil };
				~size !? { ~nhsize = ~size; ~size = nil };
			};
			before.(dirtEvent)
		};
		orbit.outBus = orbit.outBus;
	};

	"ROOM: .roomtype('stock' | 'nh') · NHHall as an orbit's .room .size".postln;
};
)
