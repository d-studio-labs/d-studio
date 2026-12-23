/**
 * A frame loop that can be started and stopped (a view only runs while it is shown).
 *
 * @param {(time: number) => void} frame called every animation frame with the page's time in ms
 * @returns {{ start: () => void, stop: () => void }}
 */
export function createLoop(frame) {
  let raf = 0
  /** @param {number} time */
  const tick = (time) => {
    frame(time)
    raf = requestAnimationFrame(tick)
  }
  return {
    start() {
      if (!raf) raf = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(raf)
      raf = 0
    },
  }
}
