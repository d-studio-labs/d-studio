/**
 * @typedef {object} Label
 * @property {string} text
 * @property {number} x px from the left of the container
 * @property {number} [y] px from its top
 * @property {number} [width] px; longer text is cut with an ellipsis
 * @property {string} [color] CSS colour; the container's own when it is not given
 */

/**
 * A pool of text spans inside `container`: `set` places the labels it is given, reusing the same
 * elements, and hides the rest. Only what changed is written to the page.
 *
 * @param {HTMLElement} container
 * @param {string} [className]
 * @returns {{ set: (labels: Label[]) => void }}
 */
export function createLabels(container, className) {
  /** @type {HTMLSpanElement[]} */
  const spans = []
  /** @type {string[]} what each span's colour was last set to */
  const colors = []
  return {
    set(labels) {
      labels.forEach((l, i) => {
        let el = spans[i]
        if (!el) {
          el = spans[i] = document.createElement('span')
          if (className) el.className = className
          container.append(el)
        }
        if (el.textContent !== l.text) el.textContent = l.text
        el.style.transform = `translate(${l.x}px, ${l.y ?? 0}px)`
        el.style.width = l.width === undefined ? '' : `${l.width}px`
        const color = l.color ?? ''
        if (colors[i] !== color) el.style.color = colors[i] = color
        el.hidden = false
      })
      for (let i = labels.length; i < spans.length; i++) spans[i].hidden = true
    },
  }
}
