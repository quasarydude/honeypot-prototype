import { useEffect, useState } from 'react'
import { DeviceFrame } from './components/DeviceFrame.tsx'
import { Photographic } from './screens/Photographic.tsx'
import { Booklet } from './screens/Booklet.tsx'
import { Foil } from './screens/Foil.tsx'
import { Splash } from './screens/Splash.tsx'

// Screens are addressed by the URL hash (#booklet), so any screen can be linked directly.
const readScreen = () => location.hash.replace('#', '') || 'intro'

export default function App() {
  const [screen, setScreen] = useState(readScreen)
  // Splash: only when the experience starts from the beginning (not on a direct #screen link).
  // 'splash' → 'reveal' (first screen mounted underneath, being uncovered) → 'done'.
  const [intro, setIntro] = useState<'splash' | 'reveal' | 'done'>(() => (readScreen() === 'intro' ? 'splash' : 'done'))
  useEffect(() => {
    const onHash = () => setScreen(readScreen())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    <DeviceFrame>
      {screen === 'booklet' ? (
        // Accept mission turns the booklet to the tactic page, then hands over to the foil
        // screen, which starts from that exact frame.
        <Booklet onAccept={() => (location.hash = 'foil')} />
      ) : screen === 'foil' ? (
        <Foil />
      ) : (
        <>
          {intro !== 'splash' && (
            // Held on its opening frame while the splash scribble uncovers it; its intro plays
            // once the reveal has finished.
            <Photographic play={intro === 'done'} onStart={() => (location.hash = 'booklet')} />
          )}
          {intro !== 'done' && <Splash onReveal={() => setIntro('reveal')} onDone={() => setIntro('done')} />}
        </>
      )}
    </DeviceFrame>
  )
}
