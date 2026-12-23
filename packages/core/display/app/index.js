// @ts-check
// the display's entry: the page (display/index.html) loads this through `@d-studio-labs/core/app`
import '../../engine/boot.js'
import { createRoot } from 'react-dom/client'
import { App } from './app.js'

createRoot(/** @type {HTMLElement} */ (document.getElementById('root'))).render(<App />)
