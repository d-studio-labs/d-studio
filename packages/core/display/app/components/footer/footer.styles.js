import { style } from '@vanilla-extract/css'

const root = style({
  gridArea: 'status',
  display: 'flex',
  gap: 20,
  alignItems: 'center',
  padding: '6px 14px',
  borderTop: '1px solid var(--line)',
  background: 'var(--panel)',
  color: 'var(--ink-dim)',
})

const strong = style({ color: 'var(--ink)', fontVariantNumeric: 'tabular-nums' })

const mono = style({ fontFamily: 'var(--mono)' })

const state = style({ selectors: { '&[data-on="1"]': { color: 'var(--accent)' } } })

const message = style({
  marginLeft: 'auto',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-kind="error"]': { color: 'var(--error)' } },
})

export default { root, strong, mono, state, message }
