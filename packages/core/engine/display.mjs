// `d-studio display`: timeline and spatial views of whatever `d-studio play` is
// playing. No index.html, no vite.config.js needed in the project; both
// live in the package (display/, engine/vite-plugin.js).
import { createServer, transformWithEsbuild } from 'vite'
import react from '@vitejs/plugin-react'
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin'
import { studio } from './vite-plugin.js'
import './styles-alias.js' // lets vanilla-extract take `name.styles.js` files
import { PROJECT } from './project.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../display/', import.meta.url))
const projectDir = fileURLToPath(PROJECT)

// The display's JSX lives in plain .js files. @vitejs/plugin-react only wires Fast Refresh for a .js file
// whose code already imports the JSX runtime, so turn the JSX into calls first, before the plugin looks.
// (Only this package's own source: in a real install that sits under node_modules/@d-studio-labs/core.)
const jsxInJs = {
  name: 'd-studio:jsx-in-js',
  enforce: /** @type {const} */ ('pre'),
  /** @param {string} code @param {string} id */
  transform(code, id) {
    const file = id.split('?')[0]
    if (!/\/(packages\/core|@d-studio-labs\/core)\/display\/.*\.js$/.test(file) || file.endsWith('.styles.js')) return
    return transformWithEsbuild(code, file, { loader: 'jsx', jsx: 'automatic', jsxDev: true })
  },
}

const server = await createServer({
  root,
  plugins: [
    studio({ projectDir }),
    jsxInJs,
    // the display's own components and styles (*.styles.js): it is source inside this package, which in a
    // real install sits under node_modules, where the React plugin skips files by default
    react({ include: /\.(js|jsx)$/, exclude: /\/node_modules\/(?!@d-studio-labs\/core\/)/ }),
    vanillaExtractPlugin(),
  ],
  server: { open: true, hmr: { overlay: false } },
  optimizeDeps: {
    // pre-bundle together so the engine and your tracks share one @strudel/core
    include: [
      '@strudel/core',
      '@strudel/mini',
      'react',
      'react/jsx-runtime',
      'react/jsx-dev-runtime',
      'react-dom/client',
    ],
    // display/app/store imports virtual:d-studio-tracks (vite-plugin.js's `load` hook).
    // Inside this monorepo @d-studio-labs/core is workspace-symlinked, so
    // the app resolves outside any node_modules and this never mattered —
    // but in a real install (a project's actual node_modules copy), Vite's
    // dependency-scan pass treats it as pre-bundle-able and runs it through
    // a bare esbuild scan that doesn't carry Vite plugin hooks, so it can't
    // resolve the virtual import and crashes. Harmless to exclude: the app
    // is the entry itself, not something worth pre-bundling anyway.
    exclude: ['@d-studio-labs/core'],
  },
})
await server.listen()
server.printUrls()
