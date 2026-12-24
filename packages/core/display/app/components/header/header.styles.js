import { globalStyle, style } from '@vanilla-extract/css'

const root = style({
  gridArea: 'header',
  height: 44,
  display: 'grid',
  gridTemplateColumns: '1fr auto 1fr',
  alignItems: 'center',
  padding: '0 18px',
  fontSize: 12,
  background: 'var(--panel)',
  borderBottom: '1px solid var(--line)',
})
const song = style({ display: 'flex', alignItems: 'center', gap: 14 })
const brand = style({ fontFamily: 'var(--sans)', fontWeight: 700, fontSize: 13 })
const mono = { fontFamily: 'var(--mono)' }
// the transport is the middle column; the time and the position hang off its sides, so it stays centred
const center = style({ position: 'relative', display: 'grid', placeItems: 'center' })
// the readouts keep clear of the rewind button on one side and the loop button on the other
const READOUT_GAP = 70
const readout = style({
  ...mono,
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
})
const time = style([readout, { right: '100%', marginRight: READOUT_GAP }])
const position = style([readout, { left: '100%', marginLeft: READOUT_GAP }])
const transport = style({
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
  selectors: {
    '&:hover:not(:disabled)': { color: 'var(--accent)' },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
    '&:focus-visible': { outline: '1px solid var(--accent)', outlineOffset: 2 },
  },
})
globalStyle(`${transport} svg`, { fill: 'currentColor' })
// rewind: the same round button, hung off the left of play so play stays on the exact middle
const rewind = style([
  transport,
  { position: 'absolute', right: '100%', marginRight: 10, top: '50%', transform: 'translateY(-50%)' },
])
// loop: the same round button, hung off the right of play; lit while the engine is looping
const loop = style([
  transport,
  {
    position: 'absolute',
    left: '100%',
    marginLeft: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    selectors: { '&[aria-pressed="true"]': { color: 'var(--accent)', background: 'var(--pill-on)' } },
  },
])
const tempo = style({ ...mono, display: 'flex', gap: 24, alignItems: 'center', justifyContent: 'flex-end' })

// the master's peak and loudness: kept in the layout while nothing arrives, so the tempo beside it stays
// put; lit while the limiter is working; and dropped on a window too narrow to fit it beside the position
const meter = style({
  fontVariantNumeric: 'tabular-nums',
  visibility: 'hidden',
  selectors: { '&[data-live="1"]': { visibility: 'visible' } },
  '@media': { '(max-width: 1150px)': { display: 'none' } },
})
// the labels set their own colour, so the lit state has to reach them, not the pill
globalStyle(`${meter}[data-limiting="1"] > span`, { color: 'var(--accent)' })
const unit = style({ color: 'var(--ink-dim)' })
const value = style({ display: 'inline-block', minWidth: '5ch', textAlign: 'right' })

export default { root, song, brand, time, position, center, transport, rewind, loop, tempo, meter, unit, value }
