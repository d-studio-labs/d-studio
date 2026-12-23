// ── Song time for the engine log and the display: "3:36 / 10:00" ──
// Runs in Node and the browser alike, so no imports.

/**
 * Seconds as m:ss (minutes keep counting past an hour).
 *
 * @param {number} s
 * @returns {string}
 */
export const mmss = (s) => {
  const whole = Math.max(0, Math.floor(s))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/**
 * Where a cycle sits in the song: "3:36 / 10:00", with the pass once it loops
 * ("0:12 / 10:00 ×2"). Without a song length, just the time since cycle 0.
 *
 * @param {number} cycle
 * @param {number} cps
 * @param {number} [bars] the track's BARS
 * @returns {string}
 */
export const songTime = (cycle, cps, bars) => {
  if (!bars) return mmss(cycle / cps)
  const pass = Math.floor(cycle / bars)
  const at = `${mmss((cycle - pass * bars) / cps)} / ${mmss(bars / cps)}`
  return pass > 0 ? `${at} ×${pass + 1}` : at
}

/**
 * The song bar the scheduler's cycle count stands for. A looped play (`--from 96 --to 128`)
 * runs the song's bars `from` up to `to` over and over, while the scheduler keeps counting from 0.
 *
 * @param {number} cycle
 * @param {{ from: number, to: number } | null} [loop]
 * @returns {number}
 */
export const songBar = (cycle, loop) => {
  if (!loop) return cycle
  const len = loop.to - loop.from
  return loop.from + (((cycle % len) + len) % len)
}

/**
 * Bar.beat.sixteenth, 1-based, 4/4: "011.2.4".
 *
 * @param {number} cycle
 * @returns {string}
 */
export const position = (cycle) => {
  const bar = Math.floor(cycle)
  const f = cycle - bar
  return `${String(bar + 1).padStart(3, '0')}.${Math.floor(f * 4) + 1}.${(Math.floor(f * 16) % 4) + 1}`
}
