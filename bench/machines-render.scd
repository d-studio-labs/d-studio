// machines-render: renders notes of packages/synths/machines.scd (dsid, dfm, dvox), and dsaw and dkeys for level, to wav, one file per variant,
// on a private scsynth (port 57198) so a running SuperDirt is left alone. Realtime, so a render takes its length.
// Run: sclang bench/machines-render.scd [outDir] [only]     only: a name prefix, e.g. dvox
(
var outDir = thisProcess.argv[0] ? "/tmp/machines";
var only = thisProcess.argv[1];
var dir = PathName(thisProcess.nowExecutingPath).pathOnly +/+ "../packages/synths/";
var dur = 2;
// [name, synth, args]: the same note, a C3 (130.81 Hz) unless the args say another
var c3 = 130.81;
var variants = [
	[\dsid_tri, \dsid, [\wave, 0]], [\dsid_saw, \dsid, [\wave, 1]], [\dsid_pulse, \dsid, [\wave, 2, \pw, 0.5]],
	[\dsid_pulse_thin, \dsid, [\wave, 2, \pw, 0.15]], [\dsid_pulse_sweep, \dsid, [\wave, 2, \pw, 0.5, \pwrate, 1]],
	[\dsid_mix, \dsid, [\wave, 3]], [\dsid_noise, \dsid, [\wave, 4]],
	[\dsid_ring, \dsid, [\wave, 0, \osc2mode, 1, \osc2freq, 190]], [\dsid_sync, \dsid, [\wave, 1, \osc2mode, 2, \osc2freq, 332.6]],
	[\dsid_ringsync, \dsid, [\wave, 1, \osc2mode, 3, \osc2freq, 332.6]],
	[\dfm_sine, \dfm, [\fmi, 0]], [\dfm_bright, \dfm, [\fmi, 1.57, \fmh, 1]], [\dfm_two, \dfm, [\fmi, 1.57, \fmh, 1, \fmi2, 1.57, \fmh2, 3, \tone, 1370]],
	[\dfm_bell, \dfm, [\fmi, 3, \fmh, 3.5, \fmdecay, 0.6]], [\dfm_fb, \dfm, [\fmi, 1.5, \fmh, 1, \fmfb, 0.85]],
	[\dfm_tone, \dfm, [\fmi, 4, \fmh, 2, \tone, 1370]],
	[\dvox_a, \dvox, [\vox1, 0.9, \vox2, 0.4]], [\dvox_i, \dvox, [\vox1, 0.1, \vox2, 0.95]], [\dvox_u, \dvox, [\vox1, 0.1, \vox2, 0.2]],
	[\dvox_o, \dvox, [\vox1, 0.55, \vox2, 0.3]], [\dvox_whisper, \dvox, [\vox1, 0.7, \vox2, 0.6, \breath, 1]],
	[\dvox_mid, \dvox, [\vox1, 0.5, \vox2, 0.5, \breath, 0.4]],
	// references for level: the base synths at the same note
	[\ref_dsaw, \dsaw, []], [\ref_dkeys, \dkeys, []]
];
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
s = Server(\machines, NetAddr("127.0.0.1", 57198));
Server.default = s;
s.options.numOutputBusChannels = 2;
s.options.numWireBufs = 256;
File.mkdir(outDir);
s.waitForBoot {
	~dirt = (numChannels: 2);
	(dir +/+ "d-studio.scd").load;
	(dir +/+ "machines.scd").load;
	s.sync;
	variants.do { |v|
		if (only.isNil or: { v[0].asString.beginsWith(only) }) {
			s.record(outDir +/+ "%.wav".format(v[0]), numChannels: 2, bus: 0);
			s.sync;
			Synth(v[1], [\freq, c3, \sustain, dur] ++ v[2]);
			(dur + 0.3).wait;
			s.stopRecording;
			0.2.wait;
		}
	};
	0.exit;
};
)
