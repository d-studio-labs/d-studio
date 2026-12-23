// ── `name.styles.js` as vanilla-extract style files ──
// @vanilla-extract/vite-plugin decides what to process with `cssFileFilter`, a RegExp that
// only matches `*.css.js` (and friends). This widens that one regex to take `*.styles.js` too.
import { cssFileFilter } from '@vanilla-extract/integration'

const STYLES = /\.styles\.js(\?used)?$/
const test = cssFileFilter.test.bind(cssFileFilter)
cssFileFilter.test = (id) => test(id) || STYLES.test(id)
