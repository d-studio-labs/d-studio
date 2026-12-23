// @ts-check
import { useEffect } from 'react'
import { MODES } from './store/store.types.js'
import { store } from './store'
import { Footer } from './components/footer'
import { Views } from './components/views'
import styles from './app.styles.js'
import './overlay.styles.js'

/**
 * The display: lanes and playhead for whatever `d-studio play` is playing. No audio and no
 * controls here: SuperDirt plays, this page follows its clock.
 *
 * @returns {import('react').ReactElement}
 */
export function App() {
  useEffect(() => {
    /** @param {KeyboardEvent} e */
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const mode = MODES[Number(e.key) - 1]
      if (mode) store.setMode(mode)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={styles.shell}>
      <Views />
      <Footer />
    </div>
  )
}
