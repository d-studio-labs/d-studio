// ── dvox: a held vowel that moves, one per bar: ah, ee, oo, oh ──
// vox1 is the mouth (closed to open), vox2 the tongue (back to front).
import { note } from '@strudel/core'
import '@d-studio-labs/core/machines'

export const vox = note('<c3 eb3 g2 bb2>')
  .sound('dvox')
  .vox1('<0.9 0.1 0.1 0.55>')
  .vox2('<0.4 0.95 0.2 0.3>')
  .clip(1)
  .gain(0.7)
