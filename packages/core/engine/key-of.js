// ── A vertical position key for an event: pitch for notes, name for samples ──
import { noteToMidi } from '@strudel/core'

/**
 * @param {any} value an event's value
 * @returns {number | string}
 */
export function keyOf(value) {
  if (value == null || typeof value !== 'object') return String(value)
  const n = value.note ?? value.n
  if (typeof n === 'number') return n
  if (typeof n === 'string') {
    try {
      return noteToMidi(n)
    } catch {
      return n
    }
  }
  return `${value.s ?? '?'}`
}
