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
const song = style({ display: 'flex', alignItems: 'baseline', gap: 18 })
const brand = style({ fontFamily: 'var(--sans)', fontWeight: 700, fontSize: 13 })
const dim = style({ color: 'var(--ink-dim)' })
const mono = { fontFamily: 'var(--mono)' }
// the transport is the middle column; the time and the position hang off its sides, so it stays centred
const center = style({ position: 'relative', display: 'grid', placeItems: 'center' })
const readout = style({
  ...mono,
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
})
const time = style([readout, { right: '100%', marginRight: 32 }])
const position = style([readout, { left: '100%', marginLeft: 32 }])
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
  },
})
globalStyle(`${transport} svg`, { fill: 'currentColor' })
const tempo = style({ ...mono, display: 'flex', gap: 24, justifyContent: 'flex-end' })

export default { root, song, brand, dim, time, position, center, transport, tempo }
