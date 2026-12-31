// ── machines: the dsid, dfm and dvox synths (packages/synths/machines.scd), four bars ──
// `npm run dirt`, then `npm run play -- machines`. Each part is one machine; edit a file and save to hear it change.
import { sid } from './sid.js'
import { fm } from './fm.js'
import { vox } from './vox.js'

export const BPM = 100
export const BARS = 4

export const parts = {
  sid,
  fm,
  vox,
}
