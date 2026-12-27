// Point Node at each package's ESM "module" build, like Vite, and pass the
// parent's ?v= down to project imports so a save re-evaluates the whole track.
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
  const result = nextResolve(specifier, context)
  const v = context.parentURL && new URL(context.parentURL).searchParams.get('v')
  if (v && result.url.startsWith('file:') && !result.url.includes('/node_modules/')) {
    const url = new URL(result.url)
    url.searchParams.set('v', v)
    return { ...result, url: url.href }
  }
  return result
}
