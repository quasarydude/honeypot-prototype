import { useEffect, useState } from 'react'
import { DeviceFrame } from './components/DeviceFrame.tsx'
import { Photographic } from './screens/Photographic.tsx'
import { Booklet } from './screens/Booklet.tsx'
import { Foil } from './screens/Foil.tsx'
import { Splash } from './screens/Splash.tsx'
import { Assess } from './screens/Assess.tsx'
import { Answer } from './screens/Answer.tsx'
import { Menu, MenuProvider } from './components/menu/Menu.tsx'
import { ContrastProvider } from './components/contrast.tsx'

// Screens are addressed by the URL hash (#booklet), so any screen can be linked directly. No hash:
// the splash, then the home screen; #home (or any unknown hash): the home screen, no splash.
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
  const [menu, setMenu] = useState(false)

  return (
    <DeviceFrame>
      <ContrastProvider>
      <MenuProvider open={() => setMenu(true)}>
      {screen === 'booklet' ? (
        // Accept mission turns the booklet to the tactic page, then hands over to the foil
        // screen, which starts from that exact frame.
        <Booklet onAccept={() => (location.hash = 'foil')} />
      ) : screen === 'foil' ? (
        <Foil />
      ) : screen === 'assess' ? (
        <Assess />
      ) : screen === 'answer' ? (
        <Answer />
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
      {/* Over every screen: opened by any screen's menu button. */}
      <Menu isOpen={menu} onClose={() => setMenu(false)} />
      </MenuProvider>
      </ContrastProvider>
    </DeviceFrame>
  )
}
