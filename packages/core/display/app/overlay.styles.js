// The spatial view builds its legend and its view buttons itself (engine/spatial.js) and
// finds them by id. Their styles live here until that DOM moves into React components.
import { globalStyle } from '@vanilla-extract/css'

globalStyle('#legend', {
  position: 'absolute',
  top: 10,
  right: 12,
  zIndex: 2,
  display: 'grid',
  gap: 1,
  padding: 6,
  border: '1px solid var(--line)',
  background: 'rgb(14 14 13 / 0.7)',
  fontSize: 12,
})
globalStyle('#legend[hidden]', { display: 'none' })
globalStyle('#legend .row', {
  display: 'grid',
  gridTemplateColumns: '8px 76px 52px 96px',
  alignItems: 'center',
  gap: 8,
  padding: '1px 4px',
  color: 'var(--ink-dim)',
  cursor: 'pointer',
})
globalStyle('#legend .row.on', { color: 'var(--ink)' })
globalStyle('#legend .row.pin', { outline: '1px solid var(--accent)' })
globalStyle('#legend .crowd', { whiteSpace: 'pre', padding: '4px 4px 0', color: '#e0743a' })
globalStyle('#legend .crowd:empty', { display: 'none' })
globalStyle('#legend .sw', { width: 8, height: 8, borderRadius: '50%' })
globalStyle('#legend .bar', { height: 3, background: 'var(--line)' })
globalStyle('#legend .bar i', { display: 'block', height: '100%', background: 'currentColor', transformOrigin: 'left' })

globalStyle('#views', {
  position: 'absolute',
  top: 10,
  left: 12,
  zIndex: 2,
  display: 'flex',
  gap: 4,
  flexWrap: 'wrap',
  maxWidth: '62%',
  fontSize: 12,
})
globalStyle('#views[hidden]', { display: 'none' })
globalStyle('#views button', {
  font: 'inherit',
  color: 'var(--ink-dim)',
  background: 'rgb(14 14 13 / 0.7)',
  border: '1px solid var(--line)',
  padding: '2px 8px',
  cursor: 'pointer',
})
globalStyle('#views button.on', { color: 'var(--accent)', borderColor: 'var(--accent)' })
