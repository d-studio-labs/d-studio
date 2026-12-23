import { globalStyle, style } from '@vanilla-extract/css'
import { BOTTOM, FOOT, HEAD, NAME_W, RULER, TOOLS, TOP } from './timeline.constants.js'

// the text and the bands over the timeline canvas, in the same grid cell; it takes no clicks. The
// bands are opaque, so rows scrolled under the toolbar, the ruler or the foot do not show.
const root = style({
  gridArea: 'view',
  position: 'relative',
  overflow: 'hidden',
  pointerEvents: 'none',
  fontSize: 12,
  vars: { '--row-h': '56px', '--scroll': '0px' },
})

/** @type {import('@vanilla-extract/css').StyleRule} */
const band = { position: 'absolute', left: 0, right: 0 }

const toolbar = style({
  ...band,
  top: 0,
  height: HEAD,
  display: 'grid',
  gridTemplateColumns: '1fr auto 1fr',
  alignItems: 'center',
  padding: '0 18px',
  background: 'var(--panel)',
  borderBottom: '1px solid var(--line)',
})
const song = style({ display: 'flex', alignItems: 'baseline', gap: 18 })
const brand = style({ fontFamily: 'var(--sans)', fontWeight: 700, fontSize: 13 })
const dim = style({ color: 'var(--ink-dim)' })
const mono = { fontFamily: 'var(--mono)' }
const clock = style({ ...mono, display: 'flex', gap: 140, fontVariantNumeric: 'tabular-nums' })
// the transport sits left of the clock without moving it off the middle
const center = style({ position: 'relative' })
const transport = style({
  position: 'absolute',
  right: '100%',
  top: '50%',
  marginRight: 40,
  transform: 'translateY(-50%)',
  display: 'grid',
  placeItems: 'center',
  width: 28,
  height: 28,
  padding: 0,
  color: 'var(--ink)',
  background: 'transparent',
  border: '1px solid var(--line)',
  borderRadius: '50%',
  cursor: 'pointer',
  pointerEvents: 'auto',
  selectors: {
    '&:hover:not(:disabled)': { color: 'var(--accent)' },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
  },
})
globalStyle(`${transport} svg`, { fill: 'currentColor' })
const tempo = style({ ...mono, display: 'flex', gap: 24, justifyContent: 'flex-end' })

// the bar numbers, each with a tick under it
const ruler = style({ ...band, ...mono, top: HEAD, height: RULER, background: 'var(--bg)', overflow: 'hidden' })
globalStyle(`${ruler} > span`, {
  position: 'absolute',
  left: 0,
  top: 0,
  paddingTop: 4,
  lineHeight: '14px',
  color: 'var(--ink-dim)',
})
globalStyle(`${ruler} > span::after`, {
  content: '""',
  position: 'absolute',
  left: -4,
  top: RULER - 8,
  width: 1,
  height: 8,
  background: 'var(--ink-dim)',
})

const foot = style({ ...band, ...mono, bottom: TOOLS, height: FOOT, background: 'var(--panel)', overflow: 'hidden' })
globalStyle(`${foot} > span`, {
  position: 'absolute',
  left: 0,
  top: 0,
  paddingTop: 7,
  lineHeight: '12px',
  color: 'var(--ink-dim)',
  fontVariantNumeric: 'tabular-nums',
})
globalStyle(`${foot} > span::before`, {
  content: '""',
  position: 'absolute',
  left: -4,
  top: 0,
  width: 1,
  height: 5,
  background: 'var(--ink-dim)',
})

// the clip names: placed by the view, already scrolled
const titles = style({ position: 'absolute', left: 0, right: 0, top: TOP, bottom: BOTTOM, overflow: 'hidden' })
globalStyle(`${titles} > span`, {
  position: 'absolute',
  left: 0,
  top: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: '#fff',
  lineHeight: '14px',
})

const headers = style({
  position: 'absolute',
  left: 0,
  top: TOP,
  bottom: BOTTOM,
  width: NAME_W,
  overflow: 'hidden',
  background: 'var(--panel)',
})
const headerList = style({ transform: 'translateY(calc(-1 * var(--scroll)))' })
const header = style({
  position: 'relative',
  height: 'var(--row-h)',
  display: 'flex',
  gap: 14,
  padding: '7px 8px 0 14px',
  borderBottom: '1px solid var(--line)',
  selectors: { '&[data-muted="1"]': { opacity: 0.4 } },
})
// the part's colour, as on its clips
const stripe = style({ position: 'absolute', left: 0, top: 0, bottom: 1, width: 3 })
const index = style({ ...mono, color: 'var(--ink-dim)', width: 14, flex: 'none' })
const name = style({
  fontFamily: 'var(--sans)',
  fontWeight: 500,
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
})
// the part's level, from the measured field: the view sets the fill's width and shows it when a field arrives
const meter = style({
  position: 'absolute',
  left: 36,
  right: 12,
  bottom: 8,
  height: 3,
  borderRadius: 2,
  background: 'var(--line)',
  overflow: 'hidden',
})
globalStyle(`${meter} > i`, {
  display: 'block',
  height: '100%',
  transformOrigin: '0 50%',
  transform: 'scaleX(0)',
  willChange: 'transform',
})
const tag = style({ color: 'var(--ink-dim)', fontSize: 11 })
const error = style({ color: 'var(--error)', fontSize: 11, whiteSpace: 'normal' })

// the loop's two markers on the ruler: the view moves them
/** @type {import('@vanilla-extract/css').StyleRule} */
const marker = {
  position: 'absolute',
  left: 0,
  top: HEAD + 3,
  width: 9,
  height: 11,
  background: '#3f7cff',
}
const loopFrom = style({ ...marker, clipPath: 'polygon(0 0, 100% 0, 0 100%)' })
const loopTo = style({ ...marker, clipPath: 'polygon(0 0, 100% 0, 100% 100%)' })

// the playhead: a white line from the ruler down to the foot, with a round head; the view moves it
const playhead = style({
  position: 'absolute',
  left: 0,
  top: HEAD + 4,
  bottom: BOTTOM,
  width: 1.5,
  background: '#fff',
  willChange: 'transform',
  selectors: {
    '&::before': {
      content: '""',
      position: 'absolute',
      left: -4.25,
      top: -2,
      width: 10,
      height: 10,
      borderRadius: '50%',
      background: '#fff',
    },
  },
})

// the zoom and follow buttons, along the bottom; these take clicks
const tools = style({
  ...band,
  bottom: 0,
  height: TOOLS,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: 8,
  padding: '0 14px',
  background: 'var(--panel)',
  borderTop: '1px solid var(--line)',
  pointerEvents: 'auto',
})
const tool = style({
  minWidth: 30,
  height: 24,
  padding: '0 9px',
  font: 'inherit',
  color: 'var(--ink-dim)',
  background: 'transparent',
  border: '1px solid var(--line)',
  borderRadius: 6,
  cursor: 'pointer',
  selectors: {
    '&:hover:not(:disabled)': { color: 'var(--ink)' },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
    '&[aria-pressed="true"]': { color: 'var(--accent)' },
  },
})

export default {
  tools,
  tool,
  root,
  toolbar,
  song,
  brand,
  dim,
  clock,
  center,
  transport,
  tempo,
  ruler,
  foot,
  titles,
  headers,
  headerList,
  header,
  stripe,
  index,
  name,
  meter,
  tag,
  error,
  loopFrom,
  loopTo,
  playhead,
}
