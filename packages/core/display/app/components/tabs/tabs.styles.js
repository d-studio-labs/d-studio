import { style } from '@vanilla-extract/css'

const nav = style({ display: 'flex', gap: 2 })

const tab = style({
  font: 'inherit',
  color: 'var(--ink-dim)',
  background: 'none',
  border: '1px solid transparent',
  padding: '0 8px',
  cursor: 'pointer',
  selectors: { '&[aria-selected="true"]': { color: 'var(--accent)', borderColor: 'var(--line)' } },
})

export default { nav, tab }
