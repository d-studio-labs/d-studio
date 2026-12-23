import { Geometry, Mesh, Program } from 'ogl'

// A rectangle is four numbers in CSS pixels from the top left, a colour and an alpha; the vertex
// shader turns them into clip space, so no camera. One draw call for any number of them.
const VERTEX = /* glsl */ `#version 300 es
in vec2 corner;
in vec4 rect;
in vec4 color;
uniform vec2 uRes;
out vec4 vColor;
void main() {
  vec2 p = (rect.xy + corner * rect.zw) / uRes;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  vColor = color;
}
`
const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 outColor;
void main() {
  outColor = vColor;
}
`
const CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])

/**
 * @typedef {object} Quads
 * @property {() => void} begin start a frame's batch
 * @property {(x: number, y: number, w: number, h: number, color: readonly number[], alpha?: number) => void} rect
 * @property {() => void} end upload the batch
 * @property {(size: { width: number, height: number }) => void} resize
 */

/**
 * A batch of solid rectangles drawn in order, with alpha, as instanced quads.
 *
 * @param {import('./surface.js').Surface} surface
 * @param {number} [capacity] starting size; the batch doubles when it is full
 * @returns {Quads}
 */
export function createQuads({ gl, scene }, capacity = 2048) {
  let cap = capacity
  let rects = new Float32Array(cap * 4)
  let colors = new Float32Array(cap * 4)
  let count = 0

  const make = () =>
    new Geometry(gl, {
      corner: { size: 2, data: CORNERS },
      rect: { size: 4, data: rects, instanced: 1 },
      color: { size: 4, data: colors, instanced: 1 },
    })
  const program = new Program(gl, {
    vertex: VERTEX,
    fragment: FRAGMENT,
    uniforms: { uRes: { value: [1, 1] } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    cullFace: false,
  })
  const mesh = new Mesh(gl, { geometry: make(), program, mode: gl.TRIANGLE_STRIP, frustumCulled: false })
  mesh.setParent(scene)

  function grow() {
    cap *= 2
    const r = new Float32Array(cap * 4)
    const c = new Float32Array(cap * 4)
    r.set(rects)
    c.set(colors)
    rects = r
    colors = c
    mesh.geometry = make()
  }

  return {
    begin: () => {
      count = 0
    },
    rect(x, y, w, h, color, alpha = 1) {
      if (count === cap) grow()
      const i = count * 4
      rects[i] = x
      rects[i + 1] = y
      rects[i + 2] = w
      rects[i + 3] = h
      colors[i] = color[0]
      colors[i + 1] = color[1]
      colors[i + 2] = color[2]
      colors[i + 3] = alpha
      count++
    },
    end() {
      const { rect, color } = mesh.geometry.attributes
      // only what was written goes to the GPU
      rect.data = rects.subarray(0, count * 4)
      color.data = colors.subarray(0, count * 4)
      rect.needsUpdate = color.needsUpdate = true
      mesh.geometry.setInstancedCount(count)
      mesh.visible = count > 0
    },
    resize: ({ width, height }) => {
      program.uniforms.uRes.value = [width, height]
    },
  }
}
