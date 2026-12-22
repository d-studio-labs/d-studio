// pad-spread-check: renders dstudiopad (the old file and the new one) through the real
// DirtPan, offline, with the detune-drift seed fixed, to check that spread 0 is the
// old sound and that a spread keeps the level. Run: sclang bench/pad-spread-check.scd <oldPad> <newPad> <outDir>
(
var oldPad = thisProcess.argv[0], newPad = thisProcess.argv[1], outDir = thisProcess.argv[2];
var chord = [174.614, 220, 261.626, 329.628];
var dur = 6;
var load = { |path|
	var text = File.readAllString(path);
	text = text.replace("SynthDef(\\dstudiopad", "~def = SynthDef(\\dstudiopad");
	text = text.replace(".add;", ".asBytes;");
	// (numChannels: 2).numChannels is 1 in sclang (Object:numChannels wins over the Event key), so spell it out
	text = text.replace("~dirt.numChannels", "2");
	text = text.replace("var wobble =", "var seed = RandSeed.ir(1, 1234); var wobble =");
	text.interpret;
	~def
};
var cases = [
	[\old_c, oldPad, 0, nil], [\new0_c, newPad, 0, 0], [\new07_c, newPad, 0, 0.7], [\new10_c, newPad, 0, 1.0],
	[\old_r, oldPad, 0.5, nil], [\new0_r, newPad, 0.5, 0], [\new07_r, newPad, 0.5, 0.7],
	[\new07_d15, newPad, 0, 0.7, 1.5], [\new07_d3, newPad, 0, 0.7, 3], [\new07_d6, newPad, 0, 0.7, 6]
];
Server.program = "/Applications/SuperCollider.app/Contents/Resources/scsynth";
fork {
	var done = Condition.new;
	cases.do { |c|
		var name = c[0], def = load.(c[1]), pan = c[2], spread = c[3];
		var args = [\sustain, dur, \pan, pan] ++ (spread.notNil.if { [\spread, spread] } { [] }) ++ (c[4].notNil.if { [\drive, c[4]] } { [] });
		var events = [[0.0, [\d_recv, def]]] ++ chord.collect { |f| [0.0, [\s_new, \dstudiopad, -1, 0, 0, \freq, f] ++ args] } ++ [[dur + 0.5, [\c_set, 0, 0]]];
		done.test = false;
		Score.recordNRT(events, outDir +/+ "score_%.osc".format(name), outDir +/+ "%.wav".format(name),
			options: ServerOptions.new.numOutputBusChannels_(2).sampleRate_(48000), duration: dur + 0.5, headerFormat: "WAV", sampleFormat: "int24",
			action: { done.test = true; done.signal });
		done.wait;
	};
	0.exit;
};
)
