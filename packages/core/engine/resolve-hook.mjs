import { pathToFileURL } from 'node:url'

// Point Node at each package's ESM "module" build, like Vite, and pass the
// parent's ?v= down to project imports so a save re-evaluates the whole track.
// Every @strudel/* import resolves from the project the CLI was started in, not from
// wherever this package lives: with `npm link` the engine's real path is the d-studio
// checkout, and its own node_modules would load a second copy of @strudel/core next to
// the project's (Strudel warns "loaded more than once", and the two don't share state).
const projectRoot = pathToFileURL(process.cwd() + '/').href

/**
 * Node module resolve hook (see node:module registerHooks).
 *
 * @param {string} specifier
 * @param {{ parentURL?: string }} context
 * @param {(specifier: string, context: object) => { url: string }} nextResolve
 * @returns {{ url: string }}
 */
export function resolve(specifier, context, nextResolve) {
  if (specifier === '@kabelsalat/web') {
    return nextResolve('@kabelsalat/web/dist/index.mjs', context)
  }
  if (/^@strudel\//.test(specifier)) {
    return nextResolve(specifier, { ...context, parentURL: projectRoot + 'x.js' })
  }
  const result = nextResolve(specifier, context)
  const v = context.parentURL && new URL(context.parentURL).searchParams.get('v')
  if (v && result.url.startsWith('file:') && !result.url.includes('/node_modules/')) {
    const url = new URL(result.url)
    url.searchParams.set('v', v)
    return { ...result, url: url.href }
  }
  return result
}
