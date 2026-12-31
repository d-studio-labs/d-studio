// ── dsid: a SID-style bass. A pulse with its width sweeping; the last bar adds hard sync ──
import { note } from '@strudel/core'
import '@d-studio-labs/core/machines'

export const sid = note('<c2 eb2 g1 bb1>*4')
  .sound('dsid')
  .wave(2)
  .pw(0.5)
  .pwrate(0.6)
  .osc2mode('<0 0 0 2>')
  .osc2freq(332)
  .clip(0.4)
  .gain(0.8)
