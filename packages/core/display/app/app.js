import { useEffect } from 'react'
import { MODES } from './store/store.types.js'
import { store } from './store'
import { Footer } from './components/footer'
import { Header } from './components/header'
import { Views } from './components/views'
import styles from './app.styles.js'

/**
 * The display: the timeline and the sound field for whatever `d-studio play` is playing. No audio here:
 * SuperDirt plays, this page follows its clock. The one control is the transport (play and pause, space).
 *
 * @returns {import('react').ReactElement}
 */
export function App() {
  useEffect(() => {
    /** @param {KeyboardEvent} e */
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      // space on a focused button or field is theirs (a button's click, a field's space)
      if (e.key === ' ' && !(e.target instanceof Element && e.target.closest('button, input, textarea, select'))) {
        e.preventDefault()
        store.transport.toggle()
      }
      const mode = MODES[Number(e.key) - 1]
      if (mode) store.setMode(mode)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={styles.shell}>
      <Header />
      <Views />
      <Footer />
    </div>
  )
}
