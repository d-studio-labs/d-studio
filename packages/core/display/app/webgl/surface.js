import { Renderer, Transform } from 'ogl'

/**
 * @typedef {object} Surface
 * @property {import('ogl').Renderer} renderer
 * @property {import('ogl').OGLRenderingContext} gl
 * @property {import('ogl').Transform} scene
 * @property {{ width: number, height: number }} size the canvas in CSS pixels
 * @property {(fn: (size: { width: number, height: number }) => void) => void} onResize called now and on every change
 * @property {(rgb: [number, number, number]) => void} setBackground
 * @property {() => void} render clear, then draw the scene
 */

/**
 * A WebGL2 canvas for the display's views: the OGL renderer, resized with the canvas (the grid
 * sizes it) at the screen's pixel ratio, cleared to a flat colour. Hidden canvases are left alone.
 *
 * @param {HTMLCanvasElement} canvas
 * @param {{ maxDpr?: number }} [options] a cap on the pixel ratio (a 3x screen costs 9x the pixels)
 * @returns {Surface}
 */
export function createSurface(canvas, { maxDpr = 2 } = {}) {
  const renderer = new Renderer({
    canvas,
    dpr: Math.min(window.devicePixelRatio || 1, maxDpr),
    alpha: false,
    depth: false,
  })
  const gl = renderer.gl
  const scene = new Transform()
  const size = { width: 0, height: 0 }
  /** @type {Set<(size: { width: number, height: number }) => void>} */
  const listeners = new Set()

  function resize() {
    const { width, height } = canvas.getBoundingClientRect()
    if (!width || !height) return
    renderer.dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
    renderer.setSize(width, height)
    // ogl pins the canvas to pixels; the grid sizes it
    canvas.style.width = canvas.style.height = '100%'
    size.width = width
    size.height = height
    listeners.forEach((fn) => fn(size))
  }
  // sizing the canvas inside the observer's callback would make the browser report a resize loop
  let pending = 0
  new ResizeObserver(() => {
    cancelAnimationFrame(pending)
    pending = requestAnimationFrame(resize)
  }).observe(canvas)

  return {
    renderer,
    gl,
    scene,
    size,
    onResize(fn) {
      listeners.add(fn)
      if (size.width) fn(size)
    },
    setBackground: ([r, g, b]) => gl.clearColor(r, g, b, 1),
    render: () => renderer.render({ scene, sort: false, frustumCull: false }),
  }
}
