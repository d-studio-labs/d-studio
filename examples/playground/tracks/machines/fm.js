// ── dfm: bell plucks. The first operator's depth falls away over .fmdecay, so each note opens bright and settles ──
import { note } from '@strudel/core'
import '@d-studio-labs/core/machines'

export const fm = note('c4 eb4 g4 bb4 c5 bb4 g4 eb4').sound('dfm').fm(3).fmh(3.5).fmdecay(0.5).clip(1).gain(0.5)
