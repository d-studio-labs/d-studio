import { useState } from 'react'
import { root } from './spike.css.js'

/**
 * @param {{ label: string }} props
 * @returns {import('react').ReactElement}
 */
export function Probe({ label }) {
  const [n, setN] = useState(0)
  return (
    <button id="probe" className={root} onClick={() => setN(n + 1)}>
      {label}: {n}
    </button>
  )
}
