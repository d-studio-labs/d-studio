import { style } from '@vanilla-extract/css'

const root = style({
  gridArea: 'status',
  minWidth: 0, // a long message shrinks (the message ends in an ellipsis); it does not widen the column and the header with it
  display: 'flex',
  gap: 20,
  alignItems: 'center',
  padding: '4px 14px',
  borderTop: '1px solid var(--line)',
  background: 'var(--panel)',
  color: 'var(--ink-dim)',
})

// the state and the message read as one: they sit together after the tabs, and take the room before the tools,
// so the tools stay at the right edge whatever the message says
const status = style({ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 })

const state = style({
  flex: 'none',
  whiteSpace: 'nowrap',
  selectors: { '&[data-on="1"]': { color: 'var(--accent)' } },
})

const message = style({
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-kind="error"]': { color: 'var(--error)' } },
})

const tools = style({ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' })

export default { root, status, state, message, tools }
