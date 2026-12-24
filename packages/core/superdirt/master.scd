// Master bus + kick ducking. Loaded by startup.scd once SuperDirt is up.
//
// Every orbit → console (EQ + sweep filters) → glue compressor → tape warmth →
// limiter (−1 dB) → speakers,
// and a meter in this pane every 3 s while something plays:
//   master  peak −7.2 dB · ≈ −15.8 LUFS            (· limiting 1.3 dB when it works)
// LUFS here is an estimate (K-weighted, ~3 s average, no gating): close enough
// to compare against a reference, not for mastering. The same numbers go to `d-studio display`
// as /meter (peak before the limiter, peak after it, loudness; 4 Hz) on DSTUDIO_FIELD_PORT
// (default 57130), the port the spatial view's field uses.
//
// Ducking, like the browser's: a sound with .duckorbit("3:5") dips orbits 3 and 5
// as it plays (their delay and reverb tails too), then lets them back in.
//   .duckdepth(0.15)   how deep (0–1, as in superdough: gain → 1 − √depth)
//   .duckattack(0.2)   seconds to come back      .duckonset(0)   seconds to go down
//
//   DIRT_METER=0 npm run dirt     no meter lines
//
// The console is an instrument: neutral until touched, played from a pattern or OSC.
// It is a row of band slots, defined in eq-bands.json (add a slot there, nothing else).
// A slot only builds what its row allows, because every filter a slot could switch to costs CPU
// all the time: "types" (the filter types its type control may pick), "slopes" (the hp/lp steepness
// it may use), "ms" and "dyn" (false: no mid/side, no dynamic detector). Each defaults to everything.
// Each slot b1…bN has type (0 bell · 1 lowshelf · 2 highshelf · 3 hp · 4 lp, or the name),
// freq (Hz), gain (dB), q, on (0/1), slope (hp/lp: 12, 24 or 48 dB/oct) and mode
// (0 stereo · 1 mid · 2 side, or the name), set as b2_gain, b2_freq…
// A bell or shelf turns dynamic with dyn (0–1): its gain then applies only while the band's
// own level is above thresh (dB, default −30), over 6 dB, with attack and release (s).
//   s("master").b2_gain(-3)   a "master" event sets the console at its onset (lib/master.js)
//   /dstudio/master key value …   the same, now, from anything that sends OSC
//   eqlag (0.1)               seconds to glide to a new value
//   trim (0)                  dB after the console, to level-match an A/B
//   bypass (0)                1 = the mix without the console and its trim (A/B)
// The names eq-bands.json lists as aliases (eqlow, eqmid, mhpf, mres …) work as well.
(
var dirt = ~dirt, server = ~dirt.server;
var n = dirt.numChannels, numOrbits = dirt.orbits.size;
var masterBus = Bus.audio(server, n);
var duckBus = Bus.audio(server, numOrbits);   // one duck amount per orbit, summed per block
var ceiling = -1.dbamp;
var parse = { |v| v.asString.split($ ).reject(_.isEmpty).collect(_.asFloat) };   // "3 5" or 3.0
var peakPre = 0, peakPost = 0, loudness = -inf;
var displayAddr = NetAddr("127.0.0.1", ("DSTUDIO_FIELD_PORT".getenv ?? "57130").asInteger);

// the console's band slots and aliases, from eq-bands.json (the JS params are built from it too)
var table = (thisProcess.nowExecutingPath.dirname +/+ "eq-bands.json").parseYAMLFile;
var enums = (type: ["bell", "lowshelf", "highshelf", "hp", "lp"], mode: ["stereo", "mid", "side"]);
// a control's value: names for the enumerated ones (type, mode), numbers for the rest
var controlValue = { |control, v|
	if (enums[control.asSymbol].notNil and: { v.isNumber.not }) { enums[control.asSymbol].indexOfEqual(v.asString) ? 0 } { v.asFloat }
};
var slotName = { |i, control| ("b" ++ (i + 1) ++ "_" ++ control).asSymbol };
var globals = table["globals"];
var generated = table["slots"].size.collect { |i| table["controls"].collect { |c| slotName.(i, c) } }.flat;
var maps = (
	none: { |v| v },
	res: { |v| 1 / (1 - (v.clip(0, 1) * 0.95)) }   // 0–1 resonance → Q (the filters' rq = 1 − 0.95·res)
);
var aliases = IdentityDictionary.new;
// event or OSC pairs [key, value, …] → control pairs for the master synth; unknown keys are dropped
var resolve = { |pairs|
	pairs.clump(2).collect { |kv|
		var key = kv[0].asSymbol, value = kv[1], alias = aliases[key];
		if (alias.notNil) {
			alias[0].collect { |to| [to, maps[alias[1]].(value.asFloat)] }
		} {
			if (generated.includes(key)) {
				[[key, controlValue.(key.asString.split($_).last, value)]]
			} {
				if (globals.includesKey(key.asString)) { [[key, value.asFloat]] } { [] }
			}
		}
	}.flat
};
table["aliases"].keysValuesDo { |name, to|
	aliases[name.asSymbol] = if (to.isString) { [[to.asSymbol], \none] } { [to["to"].collect(_.asSymbol), to["map"].asSymbol] }
};

SynthDef(\dstudio_master, { |in, out = 0|
	var dry = In.ar(in, n), sig = dry;
	var pre, k, send = Impulse.kr(4), reset = Delay1.kr(send);   // reset after sending
	var g = { |name| NamedControl.kr(name.asSymbol, globals[name].asFloat) };
	var eqlag = g.("eqlag");
	var bypass = Lag.kr(g.("bypass"), 0.02);
	// mid/side, for stereo: a band set to mid or side filters only that half
	var toMS = { |x| [(x[0] + x[1]) / 2, (x[0] - x[1]) / 2] };
	var fromMS = { |x| [x[0] + x[1], x[0] - x[1]] };
	// console: one filter per slot, its type picked by the slot's type control
	// A slot builds only what its row in eq-bands.json allows ("types", "slopes", "ms", "dyn"; each
	// defaults to everything). SuperCollider can't skip a UGen at runtime, so a type, a 48 dB cascade,
	// mid/side or a detector a slot can never use would run (and cost CPU) all the same
	table["slots"].do { |row, i|
		var c = { |control, default| NamedControl.kr(slotName.(i, control), default) };
		var typeNames = enums[\type];
		var allowed = (row["types"] ?? typeNames).collect { |t| typeNames.indexOfEqual(t.asString) };
		var stages = ((row["slopes"] ?? [12, 24, 48]).collect(_.asInteger).maxItem / 12).asInteger;   // 12→1, 24→2, 48→4 biquads
		var useMS = (n == 2) and: { row["ms"].asString != "false" };
		var useDyn = row["dyn"].asString != "false";
		var type = c.(\type, controlValue.(\type, row["type"]));
		var on = c.(\on, 1);
		var slope = c.(\slope, 12);
		var mode = c.(\mode, 0);
		var freq = Lag.kr(c.(\freq, row["freq"].asFloat), eqlag).clip(10, 20000);
		var dyn = c.(\dyn, 0);
		var thresh = c.(\thresh, -30), attack = c.(\attack, 0.01), release = c.(\release, 0.15);
		var gainSet = Lag.kr(c.(\gain, row["gain"].asFloat), eqlag);
		var rq = 1 / Lag.kr(c.(\q, row["q"].asFloat), eqlag).max(0.1);
		var ms = if (useMS) { toMS.(sig) } { sig };
		var x = if (useMS) { Select.ar(mode > 0, [sig, ms]) } { sig };
		// dynamic: the band's own level (band-pass at the slot's freq and q, on what the slot acts on)
		// against thresh; the gain scales from none at thresh to all of it 6 dB above
		var gain = if (useDyn) {
			var heard = if (useMS) { Select.ar(mode, [Mix(x) / 2, x[0], x[1]]) } { Mix(x) / n };
			var level = Amplitude.kr(BPF.ar(heard, freq, rq), attack, release).ampdb;
			gainSet * (1 - dyn + (dyn * ((level - thresh) / 6).clip(0, 1)))
		} { gainSet };
		// the sweep filters: the first stage resonates, each further one is a plain 12 dB stage
		var steep = (slope > 18) + (slope > 36);   // 12 → 0, 24 → 1, 48 → 2
		var sweep = { |filter|
			var first = filter.(x, freq, rq);
			var second = if (stages >= 2) { filter.(first, freq, 0.7071) };
			var fourth = if (stages >= 4) { filter.(filter.(second, freq, 0.7071), freq, 0.7071) };
			var options = [first, second, fourth].select(_.notNil);
			if (options.size == 1) { first } { Select.ar(steep.clip(0, options.size - 1), options) }
		};
		var make = [
			{ BPeakEQ.ar(x, freq, rq, gain) },
			{ BLowShelf.ar(x, freq, rq, gain) },
			{ BHiShelf.ar(x, freq, rq, gain) },
			{ sweep.(BHiPass.ar(_, _, _)) },
			{ sweep.(BLowPass.ar(_, _, _)) },
		];
		var made = allowed.collect { |t| make[t].value };
		var filtered = if (made.size == 1) { made[0] } {
			Select.ar(Select.kr(type.clip(0, 4), 5.collect { |t| allowed.indexOf(t) ? 0 }), made)
		};
		// a sweep filter parked at its end (hp at 10 Hz, lp at 20 kHz) is out of the signal path:
		// a low-pass at 20 kHz still droops the top octave at 48 kHz, so "neutral" would not be neutral
		var live = Select.kr(type.clip(0, 4), [1, 1, 1, freq > 10.5, freq < 19900]);
		if (useMS) {
			// stereo: the filtered pair as it is; mid: its mid half with the original side; side: the reverse
			filtered = Select.ar(mode, [filtered, fromMS.([filtered[0], ms[1]]), fromMS.([ms[0], filtered[1]])]);
		};
		sig = Select.ar(on * live, [sig, filtered]);
	};
	// A/B: bypass drops the console and its trim together
	sig = (sig * g.("trim").dbamp * (1 - bypass)) + (dry * bypass);
	// glue: 2:1 above −18 dB, 10 ms attack so the kick's hit gets through, 150 ms release
	sig = Compander.ar(sig, Mix(sig) / n, -18.dbamp, 1, 0.5, 0.01, 0.15);
	// tape warmth: unity for quiet signals, rounds off only the peaks
	sig = (sig * 1.25).tanh / 1.25;
	pre = sig;
	sig = Limiter.ar(sig, ceiling, 0.005);
	// meter: peaks before and after the limiter, K-weighted mean square (≈ LUFS)
	k = BHiShelf.ar(BHiPass.ar(pre, 38, 2), 1500, 1, 4);
	SendReply.kr(send, '/dstudio/meter', [
		Peak.ar(pre.abs.reduce(\max), reset),
		Peak.ar(sig.abs.reduce(\max), reset),
		Mix(Lag.ar(k.squared, 1.5)),
	]);
	Out.ar(out, sig);
}).add;

// one per orbit, just before its output: scales the dry sound and the effect
// returns by whatever the ducks wrote into this orbit's duck bus
SynthDef(("dirt_duck" ++ n).asSymbol, { |dryBus, effectBus, orbitIndex, gate = 1|
	var gain = 1 - In.ar(duckBus.index + orbitIndex).clip(0, 0.99);
	EnvGen.kr(Env.asr(0, 1, 0.01), gate, doneAction: 2);
	ReplaceOut.ar(dryBus, In.ar(dryBus, n) * gain);
	ReplaceOut.ar(effectBus, In.ar(effectBus, n) * gain);
}).add;

// one per duck: down to 1 − √depth over onset, back up over attack (superdough's curve)
SynthDef(\dstudio_duckenv, { |bus, depth = 1, onset = 0, attack = 0.1|
	var floor = (1 - depth.clip(0, 1).sqrt).clip(0.01, 1);
	var gain = EnvGen.ar(Env([1, floor, 1], [onset.max(0.002), attack.max(0.002)], \exp), doneAction: 2);
	Out.ar(bus, 1 - gain);
}).add;

server.sync;

// route every orbit into the master bus, with a duck stage before its output
dirt.orbits.do { |orbit|
	var fx = orbit.globalEffects.reject { |x| x.name == \dirt_duck };
	orbit.globalEffects = fx.insert(fx.size - 1, GlobalDirtEffect(\dirt_duck, []).alwaysRun_(true));
	orbit.outBus = masterBus.index;   // rebuilds the orbit's effect chain
};
// after SuperDirt's group, so it hears every orbit
~dstudioMaster = Synth.tail(server.defaultGroup, \dstudio_master, [in: masterBus.index, out: 0]);
// space.scd decodes the ambisonic echoes into it
~dstudioMasterBus = masterBus;

// the duck module runs inside the event's bundle: the dip lands with the sound
dirt.addModule('duck', { |dirtEvent|
	var onsets = parse.(~duckonset ? 0), attacks = parse.(~duckattack ? 0.1), depths = parse.(~duckdepth ? 1);
	parse.(~duckorbit).do { |target, i|
		target = target.asInteger;
		if (target >= 0 and: { target < numOrbits }) {
			server.sendMsg(\s_new, \dstudio_duckenv, -1, 0, dirt.group,
				\bus, duckBus.index + target,
				\onset, onsets[i] ?? { onsets[0] }, \attack, attacks[i] ?? { attacks[0] },
				\depth, depths[i] ?? { depths[0] })
		}
	}
}, { ~duckorbit.notNil });

// the console from a pattern: a "master" event sets the controls it carries, at its
// onset, and plays nothing (a `play` function replaces SuperDirt's own synth start)
dirt.soundLibrary.addSynth(\master, (play: {
	var set = resolve.(currentEnvironment.keys.asArray.collect { |k| [k, currentEnvironment[k]] }.flat);
	if (set.notEmpty) { server.makeBundle(~latency, { topEnvironment[\dstudioMaster].performList(\set, set) }) };   // the event is the environment here: ~dstudioMaster would be its own key
}));

// ...or from OSC, now: /dstudio/master eqmid -3 mhpf 200
OSCdef(\dstudioMasterSet, { |msg|
	var set = resolve.(msg[1..]);
	if (set.notEmpty) { ~dstudioMaster.performList(\set, set) };
}, '/dstudio/master').permanent_(true);

OSCdef(\dstudioMeter, { |msg|
	peakPre = max(peakPre, msg[3]);
	peakPost = max(peakPost, msg[4]);
	loudness = -0.691 + (10 * msg[5].max(1e-12).log10);
	displayAddr.sendMsg('/meter', msg[3], msg[4], loudness);
}, '/dstudio/meter');

if ("DIRT_METER".getenv != "0") {
	{
		loop {
			3.wait;
			if (peakPost > 0.0003) {   // quiet below −70 dB: don't print over silence
				"master  peak % dB · ≈ % LUFS%".format(
					peakPost.ampdb.round(0.1), loudness.round(0.1),
					if (peakPre > ceiling) { " · limiting % dB".format((peakPre.ampdb + 1).round(0.1)) } { "" }
				).postln;
			};
			peakPre = 0; peakPost = 0;
		}
	}.fork(SystemClock);
};

"MASTER: console (EQ, sweep filters) · glue · tape · limiter −1 dB · ducking (.duckorbit)".postln;
)
