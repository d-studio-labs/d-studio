import { globalStyle, style } from '@vanilla-extract/css'

globalStyle(':root', {
  colorScheme: 'dark',
  vars: {
    '--bg': '#0e0e0d',
    '--panel': '#151513',
    '--line': '#262622',
    '--pill': '#1d1d1a',
    '--pill-on': '#2a2a26',
    '--grid': '#2c2c27',
    '--ink': '#d9d4c7',
    '--ink-dim': '#7d7a70',
    '--accent': '#f1efe9',
    '--error': '#ff6b5a',
    '--git': '#a6d171',
    '--sans': '"Helvetica Neue", Helvetica, Arial, sans-serif',
    '--mono': 'ui-monospace, SFMono-Regular, Menlo, monospace',
    '--lanes': '#c98a45, #4fc3c9, #8fa66a, #b97fbf, #d6c27a, #6f8fd6, #9aa6a6',
  },
})
globalStyle('*', { boxSizing: 'border-box' })
// overflow hidden: the page never scrolls, so Safari's rubber band can't bounce the canvas
globalStyle('html, body', {
  margin: 0,
  height: '100%',
  overflow: 'hidden',
  background: 'var(--bg)',
  color: 'var(--ink)',
})
// names and labels are in Helvetica Neue; the technical data (times, positions, bars, tempo, key) in --mono
// the spatial view's legend and buttons position themselves against the page
globalStyle('body', {
  position: 'relative',
  font: '13px/1.5 var(--sans)',
})
globalStyle('#root', { height: '100%' })

const shell = style({
  display: 'grid',
  gridTemplateRows: 'auto 1fr auto',
  gridTemplateAreas: '"header" "view" "status"',
  height: '100%',
})

export default { shell }
