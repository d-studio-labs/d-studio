// `d-studio display`: lanes + playhead for whatever `d-studio play` is
// playing. No index.html, no vite.config.js needed in the project; both
// live in the package (display/, engine/vite-plugin.js).
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin'
import { studio } from './vite-plugin.js'
import './styles-alias.js'
import { PROJECT } from './project.mjs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../display/', import.meta.url))
const projectDir = fileURLToPath(PROJECT)

const server = await createServer({
  root,
  plugins: [
    studio({ projectDir }),
    // the display's own JSX (in .js files) and styles (*.css.js): it is source inside this package,
    // which in a real install sits under node_modules, where both plugins skip files by default
    react({ include: /\.(js|jsx)$/, exclude: /\/node_modules\/(?!@d-studio-labs\/core\/)/ }),
    vanillaExtractPlugin(),
  ],
  esbuild: { include: /\/(packages\/core|@d-studio-labs\/core)\/engine\/.*\.js$/, exclude: [], loader: 'jsx' },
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
    // main.js imports virtual:d-studio-tracks (vite-plugin.js's `load` hook).
    // Inside this monorepo @d-studio-labs/core is workspace-symlinked, so
    // main.js resolves outside any node_modules and this never mattered —
    // but in a real install (a project's actual node_modules copy), Vite's
    // dependency-scan pass treats it as pre-bundle-able and runs it through
    // a bare esbuild scan that doesn't carry Vite plugin hooks, so it can't
    // resolve the virtual import and crashes. Harmless to exclude: main.js
    // is the entry itself, not something worth pre-bundling anyway.
    exclude: ['@d-studio-labs/core'],
  },
})
await server.listen()
server.printUrls()
