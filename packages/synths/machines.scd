// d-studio machines: synth voices after the machines of MONO2K (https://github.com/InigoHernandez/mono2k,
// GPL-3.0), itself modelled on the Elektron Monomachine. Core UGens only, so they work without sc3-plugins.
// Loaded by startup.scd with the rest of this package.
//
// These are written from MONO2K's published source (firmware/src/m2k_dsp.c and tools/gen_tables.py), in
// SuperCollider's own terms: same structure and constants, not a line-by-line port, so the sound is close and not
// identical. Each header says what is simplified. Controls are named after Strudel's own where the meaning is the
// same (pw, pwrate, fm, fmh, fm2, fmh2, fmdecay, and breath, which dowl and dwolf use), and a new name never reuses
// a Strudel one for another meaning (`vowel` and `ring` are SuperDirt effects on any sound, so dvox and dsid do
// not take them).

(
// dsid: the SID-6581 oscillator. One oscillator on the note and one wave out of five, with the chip's pulse width
// that sweeps by itself, hard sync and ring modulation against a second oscillator. Mono, like the chip.
//   wave    0 triangle, 1 saw, 2 pulse, 3 mix (the triangle AND the saw, as the chip combines them), 4 noise
//   pw      pulse duty 0-0.5 (0.5 a square, near 0 thin, 0 silent), where the sweep starts
//   pwrate  the sweep, in times round a second (0 = fixed; the machine's top is 2.7). The duty goes 0.5 to 0 and back
//   osc2mode  0 none, 1 ring (two triangles multiplied, whatever the wave), 2 sync (the second oscillator,
//           hard-synced to the note, is what you hear), 3 ring with the second synced
//   osc2freq  the second oscillator, in Hz, the same at every note (130.81 = C3). Only used by osc2mode 1-3
// Clean (band-limited saw, pulse and triangle) when osc2mode is 0 and wave is 0-2, as MONO2K's are. Mix, noise, sync and
// ring are built from a phase and alias, so the top end is grittier there, and that is part of their sound.
// Simplified: the noise is a sample-and-hold at the register's clock (16 times the pitch) in 8 bits, not the chip's
// 23-bit shift register, so it does not have its repeat; the second oscillator cannot follow another track's note.
SynthDef(\dsid, { |out, sustain = 1, pan, freq = 110, speed = 1, accelerate = 0, wave = 2, pw = 0.5, pwrate = 0, osc2mode = 0, osc2freq = 130.81|
	var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var duty = (((0.5 - pw.clip(0, 0.5) + Phasor.kr(0, pwrate * ControlDur.ir, 0, 1)) % 1) - 0.5).abs;   // 0.5 to 0 and back
	var sync = osc2mode >= 2, ring = osc2mode % 2, two = (osc2mode >= 2) * (osc2mode < 3);   // (== is not a UGen operator in sclang)
	var p1 = Phasor.ar(0, f * SampleDur.ir, 0, 1);
	var p2 = Phasor.ar(sync * (HPZ1.ar(p1) < 0), osc2freq * SampleDur.ir, 0, 1, 0.5);   // restarted half a cycle on
	var ph = Select.ar(two, [p1, p2]);
	var hf = Select.kr(two, [f, osc2freq]);
	var tri = ((ph - 0.5).abs * 4) - 1;
	var saw = (ph * 2) - 1;
	var pulse = LeakDC.ar((ph < duty) * 2 - 1);
	var tu = 1 - ((ph - 0.5).abs * 2);                                  // the triangle, 0 to 1, as the chip's counter
	var mix = (((tu * 4095).floor.bitAnd((ph * 4095).floor) - 1024) / 2048) * 0.4688;   // 12 bits AND-ed, its mean off
	var noise = (((LFNoise0.ar(hf * 16) * 0.5 + 0.5) * 255).round * 2 - 255) / 256 * 1.03;
	var naive = Select.ar(wave.clip(0, 4), [tri, saw, pulse, mix / 0.76, noise / 0.76]);
	var clean = Select.ar(wave.clip(0, 2), [LFTri.ar(f), Saw.ar(f), LeakDC.ar(Pulse.ar(f, duty.max(0.001)))]);
	var u1 = 1 - ((p1 - 0.5).abs * 2), u2 = 1 - ((p2 - 0.5).abs * 2);
	var ringed = ((u1 * u2) - 0.25) / 0.76;                             // the product of two unipolar triangles
	var oscillator = Select.ar(((osc2mode > 0) + (wave >= 3)).clip(0, 1), [clean, naive]);
	var sig = Select.ar(ring, [oscillator, ringed]) * 0.76 * 0.5;   // the chip's peak, 2.3 dB under full scale, then -3.6 dB
	Out.ar(out, DirtPan.ar(LeakDC.ar(sig), ~dirt.numChannels, pan, env));
}).add;

// dfm: FM from the Monomachine's FM+STAT. A sine carrier on the note, phase-modulated by two sine operators side
// by side (not in a chain), each through a lowpass, so a high modulator goes in shallower. Mono.
//   fmi     first operator's depth, the modulation index (0 off; 1.5 a bright tone, up to 14 a harsh one). In a
//           pattern it is .fm(), which Strudel sends as fmi
//   fmh     its frequency as a ratio of the note. The machine's 24 steps are 1/64 1/32 1/16 3/32 1/8 5/32 3/16 1/4
//           5/16 3/8 7/16 1/2 5/8 3/4 7/8 1 1.25 1.5 1.75 2 2.5 3 3.5 4, but any value is fine here
//   fmi2    second operator's depth, the same scale (0 off). In a pattern, .fm2()
//   fmh2    its ratio
//   fmfb    first operator's feedback onto itself, in radians. 0 off, up to 1 is the machine's clean range; past it
//           the sound turns noisy sooner than the machine's does (its feedback averages two samples, this one's is a
//           single sample)
//   fmdecay seconds over which the first operator's depth falls from fmi to 0 (0 = it stays). FM+DYN's envelope
//   tone    the lowpass on the modulators, in Hz (20000 = open); at 1370 a modulator at 2 kHz goes in about a third
// Simplified: the machine's depth law (a curve through its knob) is a plain index here; FM+DYN's second operator
// envelope and FM+PAR's third operator are not built.
SynthDef(\dfm, { |out, sustain = 1, pan, freq = 110, speed = 1, accelerate = 0, fmi = 1.5, fmh = 1, fmi2 = 0, fmh2 = 2, fmfb = 0, fmdecay = 0, tone = 20000|
	var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
	var f = freq * DirtFreqScale.kr(speed, accelerate, sustain);
	var k = exp(-2pi * tone.clip(20, 20000) * SampleDur.ir);                      // two one-poles each, as the machine
	var depth1 = fmi * Select.kr(fmdecay > 0, [1, EnvGen.kr(Env([1, 0], [fmdecay.max(0.001)], -4))]);
	var m1 = SinOscFB.ar(f * fmh, fmfb);
	var m2 = SinOsc.ar(f * fmh2);
	var t1 = OnePole.ar(OnePole.ar(m1, k), k);
	var t2 = OnePole.ar(OnePole.ar(m2, k), k);
	var sig = SinOsc.ar(f, (t1 * depth1) + (t2 * fmi2)) * 0.3;                     // 4.4 dB under dsaw's level at fm 1.5
	Out.ar(out, DirtPan.ar(LeakDC.ar(sig), ~dirt.numChannels, pan, env));
}).add;

// dvox: the Monomachine's VO-6, a cascade formant voice. An impulse each period and noise, a 188 Hz high-pass, then
// four resonators in series: the first two move with vox1 and vox2 (the vowel), the other two stand at 2495 and
// 3527 Hz. Then a 10:1 compressor, so a vowel is as loud as the next, and a 27 ms fade-in on each note. Mono.
//   vox1    first formant, 0-1 (199 Hz up to 702 Hz): closed to open mouth
//   vox2    second formant, 0-1 (416 Hz up to 2757 Hz; 0-0.1 sits near 460, then it steps): back to front tongue
//   breath  0-1, the impulse faded into noise (0 a pure voice, 1 a whisper)
// The two curves are the machine's measured points (MONO2K's gen_tables.py VO_F1 and VO_F2), joined by straight
// lines. Simplified: the compressor follows the level over 25 ms, drops its gain at once, lets it up at 0.23 dB a
// millisecond, and starts from -25 dB at each note, as MONO2K's does, but it is built from SuperCollider's
// RunningSum and Slew, not MONO2K's own detector. The pitch is exact where the machine rounds down to a whole hertz
// (that makes its low notes flat). The machine's own consonant controls (CONS, CLEN, CVOL) and its V-SW switch are not built, and are marked "to come" in MONO2K too.
SynthDef(\dvox, { |out, sustain = 1, pan, freq = 110, speed = 1, accelerate = 0, vox1 = 0.5, vox2 = 0.5, breath = 0|
	var env = EnvGen.ar(Env.linen(0.002, 0.996, 0.002, 1, -3), timeScale: sustain, doneAction: 2);
	var f = (freq * DirtFreqScale.kr(speed, accelerate, sustain)).max(8);
	var knobs = [0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100, 104, 108, 112, 116, 120, 124, 127];
	var f1 = [199, 210, 220, 230, 236, 242, 255, 265, 274, 284, 292, 298, 310, 319, 330, 355, 368, 400, 415, 426, 447, 468, 483, 505, 531, 543, 560, 573, 594, 622, 651, 668, 702];
	var f2 = [457, 472, 493, 416, 416, 417, 418, 416, 776, 801, 847, 884, 955, 997, 1045, 1126, 1164, 1226, 1297, 1381, 1435, 1523, 1605, 1691, 1779, 1859, 1985, 2100, 2195, 2300, 2481, 2635, 2757];
	var gv = [1, 1, 1.028, 1.027, 1.024, 1.02, 1.016, 1.012, 1.006, 1.004, 1, 0.992, 0.986, 0.979, 0.965, 0.951, 0.935, 0.917, 0.883, 0.849, 0.805, 0.745, 0.676, 0.588, 0.488, 0.358, 0.319, 0.279, 0.24, 0.201, 0.131, 0.064, 0];
	var gn = [0, 0, 0, 0, 0, 0.049, 0.081, 0.109, 0.139, 0.161, 0.185, 0.222, 0.251, 0.285, 0.328, 0.373, 0.418, 0.465, 0.524, 0.58, 0.641, 0.703, 0.765, 0.826, 0.882, 0.936, 0.976, 0.995, 0.992, 1, 1, 1, 1];
	var curve = { |points| Env(points, (knobs.drop(1) - knobs.drop(-1)), \lin) };
	var k1 = vox1.clip(0, 1) * 127, k2 = vox2.clip(0, 1) * 127, kb = breath.clip(0, 1) * 127;
	var fa = IEnvGen.kr(curve.(f1), k1), fb = IEnvGen.kr(curve.(f2), k2);
	var voice = IEnvGen.kr(curve.(gv), kb), noise = IEnvGen.kr(curve.(gn), kb) * 0.25;
	var impulse = HPZ1.ar(Saw.ar(f)) * voice * (130 / f).sqrt;           // a flat spectrum, the same level at any pitch
	var src = impulse + (WhiteNoise.ar * noise);
	var hp = src - OnePole.ar(src, exp(-2pi * 188.1 * SampleDur.ir));
	var level, gain, y = RLPF.ar(hp, fa, 100.9 / fa);
	y = RLPF.ar(y, fb, 63.2 / fb);
	y = RLPF.ar(y, 2495.3, 127.2 / 2495.3);
	y = RLPF.ar(y, 3527.1, 246.2 / 3527.1);
	level = A2K.kr(RunningSum.rms(y, 1200)).max(1e-5).ampdb;   // the true rms over 25 ms (1200 samples at 48 kHz)
	gain = Slew.kr(((-15 - level) * 0.9).min(40), 230, 100000);       // 10:1: out = 0.1 x level + 0.9 x -15 dB
	gain = gain.min(Line.kr(-24.7, 60, 84.7 / 920));                   // a fresh note starts at -25 dB and rises 0.92 dB/ms
	y = y * Lag.kr(gain.dbamp, 0.002);
	Out.ar(out, DirtPan.ar(y, ~dirt.numChannels, pan, env));
}).add;
)
