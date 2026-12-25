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

// the status takes the room between the tabs and the tools, so the tools stay at the right edge whatever it says
const message = style({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  selectors: { '&[data-kind="error"]': { color: 'var(--error)' } },
})

// the git branch, after the tabs: the icon and the name, which is cut with an ellipsis when it is long (the status gives way first)
const branch = style({
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  flex: '0 1 auto',
  minWidth: 0,
  maxWidth: 'min(280px, 30vw)',
  fontFamily: 'var(--mono)',
  color: 'var(--git)',
  whiteSpace: 'nowrap',
})
const branchName = style({ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' })

const tools = style({ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' })

export default { root, branch, branchName, message, tools }
