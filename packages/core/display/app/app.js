import { useEffect } from 'react'
import { MODES } from './store/store.types.js'
import { store } from './store'
import { Footer } from './components/footer'
import { Header } from './components/header'
import { Views } from './components/views'
import styles from './app.styles.js'

/**
 * The display: the timeline and the sound field for whatever `d-studio play` is playing. No audio here:
 * SuperDirt plays, this page follows its clock. The one control is the transport: play and pause with space,
 * rewind with Home, r for the loop, and a click on the timeline's bar ruler to seek.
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
      if (e.key === 'Home') {
        e.preventDefault()
        store.transport.rewind()
      }
      if (e.key === 'r') store.transport.toggleLoop() // not l: that is the spatial view's low camera
      // a drag on the timeline's ruler that Escape cancels has been told so (preventDefault): it is not also a clear
      if (e.key === 'Escape' && !e.defaultPrevented && store.engine()?.region) store.transport.clearRegion()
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
