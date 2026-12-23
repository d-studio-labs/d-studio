import { Geometry, Mesh, Program } from 'ogl'

// A rectangle is four numbers in CSS pixels from the top left, a colour and an alpha; the vertex
// shader turns them into clip space, so no camera. One draw call for any number of them. A
// rectangle can also be rounded and outlined: the fragment shader then works out the edge itself.
const VERTEX = /* glsl */ `#version 300 es
in vec2 corner;
in vec4 rect;
in vec4 color;
in vec2 shape;
uniform vec2 uRes;
out vec4 vColor;
out vec2 vLocal;
out vec2 vHalf;
out vec2 vShape;
void main() {
  vec2 p = (rect.xy + corner * rect.zw) / uRes;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  vColor = color;
  vHalf = rect.zw * 0.5;
  vLocal = (corner - 0.5) * rect.zw;
  vShape = shape;
}
`
const FRAGMENT = /* glsl */ `#version 300 es
precision mediump float;
in vec4 vColor;
in vec2 vLocal;
in vec2 vHalf;
in vec2 vShape;
uniform vec4 uOutline;
out vec4 outColor;
void main() {
  if (vShape.x + vShape.y == 0.0) {
    outColor = vColor;
    return;
  }
  float r = min(vShape.x, min(vHalf.x, vHalf.y));
  float d = length(max(abs(vLocal) - (vHalf - r), 0.0)) - r;
  float outer = clamp(0.5 - d, 0.0, 1.0);
  float inner = clamp(0.5 - (d + vShape.y), 0.0, 1.0);
  float edge = uOutline.a * (outer - inner);
  float a = inner + edge;
  outColor = vec4((vColor.rgb * inner + uOutline.rgb * edge) / max(a, 0.0001), vColor.a * a);
}
`
const CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])

/**
 * @typedef {object} Quads
 * @property {() => void} begin start a frame's batch
 * @property {(x: number, y: number, w: number, h: number, color: readonly number[], alpha?: number, radius?: number, border?: number) => void} rect
 *   `radius` rounds the corners and `border` draws that many px of outline inside the edge, both in px
 * @property {() => void} end upload the batch
 * @property {(size: { width: number, height: number }) => void} resize
 */

/**
 * A batch of solid rectangles drawn in order, with alpha, as instanced quads.
 *
 * @param {import('./surface.js').Surface} surface
 * @param {{ capacity?: number, outline?: [number, number, number, number] }} [options] the batch's
 *   starting size (it doubles when full) and the colour and alpha of the outlines
 * @returns {Quads}
 */
export function createQuads({ gl, scene }, { capacity = 2048, outline = [1, 1, 1, 0.85] } = {}) {
  let cap = capacity
  let rects = new Float32Array(cap * 4)
  let colors = new Float32Array(cap * 4)
  let shapes = new Float32Array(cap * 2)
  let count = 0

  const make = () =>
    new Geometry(gl, {
      corner: { size: 2, data: CORNERS },
      rect: { size: 4, data: rects, instanced: 1 },
      color: { size: 4, data: colors, instanced: 1 },
      shape: { size: 2, data: shapes, instanced: 1 },
    })
  const program = new Program(gl, {
    vertex: VERTEX,
    fragment: FRAGMENT,
    uniforms: { uRes: { value: [1, 1] }, uOutline: { value: outline } },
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
    const s = new Float32Array(cap * 2)
    r.set(rects)
    c.set(colors)
    s.set(shapes)
    rects = r
    colors = c
    shapes = s
    mesh.geometry = make()
  }

  return {
    begin: () => {
      count = 0
    },
    rect(x, y, w, h, color, alpha = 1, radius = 0, border = 0) {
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
      shapes[count * 2] = radius
      shapes[count * 2 + 1] = border
      count++
    },
    end() {
      const { rect, color, shape } = mesh.geometry.attributes
      // only what was written goes to the GPU
      rect.data = rects.subarray(0, count * 4)
      color.data = colors.subarray(0, count * 4)
      shape.data = shapes.subarray(0, count * 2)
      rect.needsUpdate = color.needsUpdate = shape.needsUpdate = true
      mesh.geometry.setInstancedCount(count)
      mesh.visible = count > 0
    },
    resize: ({ width, height }) => {
      program.uniforms.uRes.value = [width, height]
    },
  }
}
