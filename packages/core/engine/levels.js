// ── Per-orbit loudness from SuperCollider's measured sound field ──
// Shared by the views that show how loud each part is (the spatial legend, the timeline's meters).
// The field is 13 floats per orbit (space.scd's \dstudio_field): ten products of W X Y Z, then, after
// all the orbits, three band powers each. Only the first ten matter here.

export const MAX_ORBITS = 16
/** seconds the loudest level is remembered: a level is shown against it */
export const FORGET = 10
const RELEASE = 0.45 // seconds a hit stays lit after its sound is gone

/**
 * @typedef {object} Levels
 * @property {Float64Array} power each orbit's power now (W + X + Y + Z products)
 * @property {Float32Array} env its level with a release of its own: a kick hits and dies away over a
 *   fraction of a second, a pad stays
 * @property {Float32Array} loud the loudest `env` it has had lately
 * @property {(field: ArrayLike<number>, dt: number) => number} update take one field frame, `dt` seconds
 *   after the last; returns how many orbits it holds
 * @property {(orbit: number) => number} level 0 to 1: `env` against `loud`, on a square-root scale
 */

/** @returns {Levels} */
export function createLevels() {
  const power = new Float64Array(MAX_ORBITS) // not rounded: the spatial view divides the field by it
  const env = new Float32Array(MAX_ORBITS)
  const loud = new Float32Array(MAX_ORBITS).fill(1e-6)
  return {
    power,
    env,
    loud,
    update(field, dt) {
      const orbits = Math.min(MAX_ORBITS, Math.floor(field.length / 13))
      const release = Math.exp(-dt / RELEASE)
      const forget = Math.exp(-dt / FORGET)
      for (let o = 0; o < orbits; o++) {
        const at = o * 10
        // W, X, Y, Z powers: indices 0, 4, 7, 9 of an orbit's ten products
        const p = field[at] + field[at + 4] + field[at + 7] + field[at + 9]
        power[o] = p
        env[o] = Math.max(p, env[o] * release)
        loud[o] = Math.max(loud[o] * forget, env[o], 1e-6)
      }
      return orbits
    },
    level: (o) => Math.min(1, Math.sqrt(env[o] / loud[o])),
  }
}
