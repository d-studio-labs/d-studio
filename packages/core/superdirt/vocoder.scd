// Vocoder. Loaded by startup.scd after eq.scd.
//
// A channel vocoder as a module on the event's own sound: the sample (or synth) that the event
// plays is the modulator, a saw-and-noise carrier at a note you choose is shaped by its spectrum,
// band by band, so a spoken sample sings. Per event, like drive:
//   .vocoder(1)        how much of it: 0 the plain sound, 1 only the vocoded one (the module
//                      sleeps below: no .vocoder, no synth)
//   .vocnote(53)       the carrier's pitch, a MIDI note (53 = F3). A number, not a name: the
//                      sample's own pitch is the voice's, so `note` would retune it, not sing it
//   .vocgain(1)        makes up the level the narrow bands take out
//   .vocsib(0.6)       how much of the voice's own hiss (above 4.5 kHz) is let through as it is:
//                      the "s", "t" and "h" that a carrier can't make. 0 is a smoother, duller voice
// Where it sits: straight after the sound, before the filters and the envelope, so .lpf, .hpf,
// .room and the rest shape the vocoded voice. Chords: one event per note (stack them).
//
// 24 bands from 100 Hz to 8 kHz (four to the octave), each a band-pass (Q 6) on the modulator and
// on the carrier, the modulator's envelope (3 ms attack, 25 ms release: a "t" is a burst of
// 10–20 ms, and a slower envelope smears it away) moving the carrier's band. The carrier is
// saws and a little noise (a lot of it sounds harsh).
(
var dirt = ~dirt, n = ~dirt.numChannels;
var bands = 24, lo = 100, hi = 8000;

SynthDef("dirt_vocoder" ++ n, { |out, vocoder = 1, vocnote = 53, vocgain = 1, vocsib = 0.6|
	var mod = Mix(In.ar(out, n)) / n;
	var f0 = vocnote.midicps;
	var carrier = (Mix(Saw.ar(f0 * [0.998, 1, 1.002])) * 0.4) + (WhiteNoise.ar * 0.1);
	var rq = 1 / 6;
	var freqs = Array.geom(bands, lo, (hi / lo) ** (1 / (bands - 1)));
	var voiced = Mix(freqs.collect { |f|
		BPF.ar(carrier, f, rq) * Amplitude.ar(BPF.ar(mod, f, rq), 0.003, 0.025)
	}) * vocgain * 12;
	var hiss = HPF.ar(HPF.ar(mod, 4500), 4500) * vocsib;
	var amount = vocoder.clip(0, 1);
	ReplaceOut.ar(out, (In.ar(out, n) * (1 - amount)) + (((voiced + hiss) ! n) * amount));
}).add;

dirt.addModule('vocoder', { |dirtEvent|
	dirtEvent.sendSynth("dirt_vocoder" ++ n,
		[vocoder: ~vocoder, vocnote: ~vocnote ? 53, vocgain: ~vocgain ? 1, vocsib: ~vocsib ? 0.6, out: ~out])
}, { ~vocoder.notNil });
dirt.orderModules([\sound, \vocoder]);

"VOCODER: .vocoder .vocnote .vocgain .vocsib".postln;
)
