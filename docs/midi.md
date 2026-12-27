# MIDI controllers

1. Plug it in (USB). `npm run play` scans for devices every 2 seconds, so you
   can do it before or after starting. It prints `MIDI ✓ <device name>`
   when it's found.
2. Touch a knob or key: the engine prints what arrived (CC number or note).
3. Use knobs as live values and keys as a playable instrument:

   ```js
   import { cc, knob, around, midi } from '@d-studio-labs/core/midi'

   note('c2 eb2 g2').s('mysaw').lpf(cc(74).range(300, 3000)) // CC 74 → filter, 0–1 scaled
   // …or by place on the controller: knob(1) … knob(16)
   // …or as a multiplier around what the track wrote: .mul(gain(around(7, 0, 2)))

   export const parts = {
     bass: midi(bass), // keys also play this part's sound
     lead: midi(lead, { muted: true }), // part stays silent, only your keys play it
   }
   ```

Knobs must send absolute 0–127 values (not relative). The built-in mapping
(`knob(i)`, pages, pads) is for the **Arturia MiniLab mkII**
(`packages/core/lib/controllers/arturia-minilab-mk2.js`). For another
controller `cc(n)` works as is with whatever CC numbers it sends; for
`knob(i)` copy that file, fill in your device's CC numbers, and point
`lib/midi.js` at the copy. MIDI is read by the engine, so it works with
`npm run play`, not in the browser.
