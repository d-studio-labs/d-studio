// `d-studio display`: lanes, spatial and timeline views of whatever `d-studio play` is
// playing. No index.html, no vite.config.js needed in the project; both
// live in the package (display/, engine/vite-plugin.js).
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin'
import { studio } from './vite-plugin.js'
import './styles-alias.js' // lets vanilla-extract take `name.styles.js` files
import { PROJECT } from './project.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../display/', import.meta.url))
const projectDir = fileURLToPath(PROJECT)

const server = await createServer({
  root,
  plugins: [
    studio({ projectDir }),
    // the display's own JSX (in .js files) and styles (*.styles.js): it is source inside this package,
    // which in a real install sits under node_modules, where the React plugin skips files by default
    react({ include: /\.(js|jsx)$/, exclude: /\/node_modules\/(?!@d-studio-labs\/core\/)/ }),
    vanillaExtractPlugin(),
  ],
  // JSX in .js: esbuild leaves .js alone unless it is told to take it (exclude), and only for this package
  esbuild: {
    include: /\/(packages\/core|@d-studio-labs\/core)\/(engine|display)\/.*\.js$/,
    exclude: [],
    loader: 'jsx',
  },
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
