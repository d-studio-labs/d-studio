import { globalStyle, style } from '@vanilla-extract/css'
import { HEADER } from './lanes.constants.js'

// the text over the lanes canvas, in the same grid cell; it takes no clicks
const overlay = style({
  gridArea: 'lanes',
  position: 'relative',
  overflow: 'hidden',
  pointerEvents: 'none',
  display: 'flex',
  flexDirection: 'column',
  paddingTop: HEADER,
  fontSize: 11,
  selectors: { '&[hidden]': { display: 'none' } },
})

// the bar numbers (positioned by lanes.js)
const bars = style({
  position: 'absolute',
  inset: `0 0 auto 0`,
  height: HEADER,
  color: 'var(--ink-dim)',
  lineHeight: '17px',
})

globalStyle(`${bars} > span`, { position: 'absolute', left: 0, top: 0 })

// one row per part, as tall as its lane in the canvas
const row = style({ flex: 1, minHeight: 0, padding: '4px 8px', color: 'var(--ink-dim)' })
const error = style({ marginLeft: 8, color: 'var(--error)' })

export default { overlay, bars, row, error }
