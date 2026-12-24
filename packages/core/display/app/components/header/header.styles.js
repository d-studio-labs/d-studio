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
  selectors: {
    '&:hover:not(:disabled)': { color: 'var(--accent)' },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
  },
})
globalStyle(`${transport} svg`, { fill: 'currentColor' })
const tempo = style({ ...mono, display: 'flex', gap: 24, justifyContent: 'flex-end' })

export default { root, song, brand, dim, clock, center, transport, tempo }
