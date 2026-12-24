import { style } from '@vanilla-extract/css'

// a rounded capsule that groups related controls; the buttons inside it are its items
const group = style({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  height: 26,
  padding: '0 4px',
  background: 'var(--pill)',
  borderRadius: 999,
})

// one control in a pill: dim until hovered, orange and lifted while it is the chosen tab or switched on
const item = style({
  display: 'grid',
  placeItems: 'center',
  minWidth: 34,
  height: 20,
  padding: '0 10px',
  font: 'inherit',
  color: 'var(--ink-dim)',
  background: 'transparent',
  border: 0,
  borderRadius: 999,
  cursor: 'pointer',
  selectors: {
    '&:hover:not(:disabled)': { color: 'var(--ink)' },
    '&:disabled': { opacity: 0.35, cursor: 'default' },
    '&:focus-visible': { outline: '1px solid var(--accent)', outlineOffset: 1 },
    // after the hover rule at the same weight, so a chosen item stays orange under the pointer
    '&:not(:disabled)[aria-selected="true"], &:not(:disabled)[aria-pressed="true"]': {
      color: 'var(--accent)',
      background: 'var(--pill-on)',
    },
  },
})

// plain text in a pill, for a name that is shown and not pressed
const label = style({ padding: '0 10px', color: 'var(--ink)', whiteSpace: 'nowrap' })

export default { group, item, label }
