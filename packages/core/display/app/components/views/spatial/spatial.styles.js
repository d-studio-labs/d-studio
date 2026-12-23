import { style } from '@vanilla-extract/css'

// over the spatial canvas, in the same grid cell; only the buttons and the legend take the pointer
const root = style({
  gridArea: 'view',
  position: 'relative',
  overflow: 'hidden',
  pointerEvents: 'none',
  fontSize: 12,
  fontFamily: 'var(--mono)',
})

const views = style({
  position: 'absolute',
  top: 10,
  left: 12,
  display: 'flex',
  gap: 4,
  flexWrap: 'wrap',
  maxWidth: '62%',
  pointerEvents: 'auto',
})
const button = style({
  font: 'inherit',
  color: 'var(--ink-dim)',
  background: 'rgb(14 14 13 / 0.7)',
  border: '1px solid var(--line)',
  padding: '2px 8px',
  cursor: 'pointer',
  selectors: { '&[data-on="1"]': { color: 'var(--accent)', borderColor: 'var(--accent)' } },
})

const legend = style({
  position: 'absolute',
  top: 10,
  right: 12,
  display: 'grid',
  gap: 1,
  padding: 6,
  border: '1px solid var(--line)',
  background: 'rgb(14 14 13 / 0.7)',
  pointerEvents: 'auto',
})
const row = style({
  display: 'grid',
  gridTemplateColumns: '8px 76px 52px 96px',
  alignItems: 'center',
  gap: 8,
  padding: '1px 4px',
  color: 'var(--ink-dim)',
  cursor: 'pointer',
  selectors: {
    '&[data-on="1"]': { color: 'var(--ink)' },
    '&[data-pin="1"]': { outline: '1px solid var(--accent)' },
  },
})
const swatch = style({ width: 8, height: 8, borderRadius: '50%' })
const level = style({ height: 3, background: 'var(--line)' })
const fill = style({ display: 'block', height: '100%', background: 'currentColor', transformOrigin: 'left' })
const crowd = style({
  whiteSpace: 'pre',
  padding: '4px 4px 0',
  color: '#e0743a',
  selectors: { '&:empty': { display: 'none' } },
})

export default { root, views, button, legend, row, swatch, level, fill, crowd }
