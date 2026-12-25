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

const state = style({ selectors: { '&[data-on="1"]': { color: 'var(--accent)' } } })

// takes the room between the state and the tools, and ends at the tools so these do not move with it
const message = style({
  flex: 1,
  minWidth: 0,
  textAlign: 'right',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-kind="error"]': { color: 'var(--error)' } },
})

const tools = style({ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' })

export default { root, state, message, tools }
