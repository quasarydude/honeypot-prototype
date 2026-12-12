import { AnimatePresence, motion } from 'motion/react'
import { createContext, useContext, useRef, useState, type ReactNode } from 'react'
import logo from '../../assets/mnst-logo.svg'
import logoBeige from '../../assets/mnst-logo-beige.svg'
import { CloseIcon } from '../Icons.tsx'
import { Redact } from '../Redact.tsx'
import { ScribbleLayer } from '../ScribbleLayer.tsx'
import { Accessibility } from './Accessibility.tsx'
import { OperationsGuide } from './OperationsGuide.tsx'
import { LIVE, useContrast } from '../contrast.tsx'

/**
 * Menu (Figma 129:689): Black Tape, the four sections in Commie Red Dreamboat down the middle,
 * the MNST logo near the bottom (no glow behind it), and the close × where the menu button was.
 *
 * It's scribbled on over whatever screen is open, in Black Tape, as the round start screen: the
 * background, × and logo are one painted layer the marker reveals as it goes. Each item
 * appears redacted only as the marker passes its row (nothing shows ahead of it), then its bar
 * lifts. Closing rewinds the scribble, uncovering the screen.
 * Any screen's menu button opens it with `useMenu().open`. Quit game restarts the experience.
 */

const MenuContext = createContext({ open: () => {} })
export const useMenu = () => useContext(MenuContext)

export function MenuProvider({ open, children }: { open: () => void; children: ReactNode }) {
  return <MenuContext.Provider value={{ open }}>{children}</MenuContext.Provider>
}

const BLACK_TAPE = '#1b1b1b'
const ITEMS = ['Operations guide', 'Accessibility', 'Credits', 'Quit game']
const RED = '#d70c3e'
const UNREDACT = 0.12 // s after the marker passes an item before its bar lifts
const CLOSE_PATH = 'M18 6L6 18M6 6L18 18' // the × icon (Icons.tsx)

// The items' font, fetched ahead so it's in before the menu is first opened.
if (typeof document !== 'undefined') document.fonts.load('18px "TAY Dreamboat"').catch(() => undefined)

// Decoded ahead, so the painted menu never waits on it.
const logoImage = new Image()
logoImage.src = logo
const logoBeigeImage = new Image() // high contrast
logoBeigeImage.src = logoBeige

export function Menu({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return <AnimatePresence>{isOpen && <MenuPanel key="menu" onClose={onClose} />}</AnimatePresence>
}

/** Quit game: start again from the home screen (fresh rounds and all), skipping the MNST splash:
 *  any hash but none skips it (see App), and #home lands on the home screen. */
function quitGame() {
  location.replace(location.pathname + location.search + '#home')
  location.reload() // replace() alone only changes the hash when it's the same page
}

function MenuPanel({ onClose }: { onClose: () => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const logoRef = useRef<HTMLImageElement>(null)
  const { high } = useContrast() // the logo goes beige in high contrast
  const closeRef = useRef<SVGSVGElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const rows = useRef<number[]>([]) // each item's bottom edge (layer px)
  const [passed, setPassed] = useState(0) // how many items the marker has gone past
  // The menu's ground is painted on as one layer (Black Tape, ×, logo), so it appears
  // exactly where the marker has been. Once painted, the live (tappable) menu takes its place,
  // laid out in the same spot, so the swap can't be seen.
  const [painted, setPainted] = useState(false)
  const [accessibility, setAccessibility] = useState(false) // the Accessibility screen, over the menu
  const [guide, setGuide] = useState(false) // the Operations guide, over the menu

  return (
    <section ref={sectionRef} aria-label="Menu" className="absolute inset-0 z-40">
      <ScribbleLayer
        // The brush presses solidly over the ×, the words and the logo, so the scribble's
        // slivers (the screen beneath showing through) never cut across them.
        keep={() => {
          const top = sectionRef.current!.getBoundingClientRect().top
          return Array.from(sectionRef.current!.querySelectorAll('[data-keep]')).map((el): [number, number] => {
            const r = el.getBoundingClientRect()
            return [r.top - top - 6, r.bottom - top + 6]
          })
        }}
        paint={async (ctx, origin) => {
          ctx.fillStyle = BLACK_TAPE
          ctx.fillRect(0, 0, origin.width, origin.height)
          const at = (el: Element) => {
            const r = el.getBoundingClientRect()
            return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height }
          }
          const logoBox = at(logoRef.current!)
          // ×: the icon's own path, stroked where it sits.
          const x = at(closeRef.current!)
          ctx.save()
          ctx.translate(x.x, x.y)
          ctx.scale(x.w / 24, x.h / 24)
          ctx.strokeStyle = document.documentElement.classList.contains('hc') ? LIVE.beige : RED
          ctx.lineWidth = 2
          ctx.lineCap = 'round'
          ctx.stroke(new Path2D(CLOSE_PATH))
          ctx.restore()
          rows.current = Array.from(listRef.current!.children).map((li) => at(li).y + at(li).h)
          // The logo.
          const mark = document.documentElement.classList.contains('hc') ? logoBeigeImage : logoImage
          await mark.decode().catch(() => undefined)
          ctx.drawImage(mark, logoBox.x, logoBox.y, logoBox.w, logoBox.h)
        }}
        draw={0.7} // quicker than the house scribble (0.95s), so the menu is readable sooner
        onReach={(y) => setPassed(rows.current.filter((bottom) => bottom <= y).length)}
        onPainted={() => setPainted(true)}
      />

      {/* The live menu: laid out from the start (the painting copies it), shown once painted.
          On close it goes at once, and the painted copy is rewound off with the scribble. */}
      <motion.div
        className="relative flex size-full flex-col items-center gap-[10px] pt-[max(24px,env(safe-area-inset-top))] pb-[max(82px,env(safe-area-inset-bottom))]"
        style={{ visibility: painted ? 'visible' : 'hidden' }}
        exit={{ opacity: 0, transition: { duration: 0 } }}
      >
        {/* Close (Menu, "Close" variant 140:476): exactly where the menu button sits. */}
        <nav data-keep className="flex w-full flex-col items-end justify-center px-6 pb-6">
          <motion.button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            whileTap={{ scale: 0.9 }}
            className="flex size-[52px] cursor-pointer items-center justify-center rounded-full text-commie-red"
          >
            <CloseIcon ref={closeRef} />
          </motion.button>
        </nav>

        {/* Sections (129:690): Dreamboat 18, tracked 1.44px, 53.46px apart, centred. Single-line
            items sit in 24px rows (as in Figma), so the gaps match. */}
        <ul ref={listRef} className="flex min-h-px w-full flex-1 flex-col items-center justify-center gap-[53.46px] px-[42px] text-center font-dreamboat text-[18px] tracking-[1.44px] text-commie-red uppercase">
          {ITEMS.map((item, i) => (
            <li
              key={item}
              data-keep
              className={`flex flex-col justify-center ${i === 0 ? 'w-[232px]' : 'h-[24px] w-full'}`}
              // Shows (redacted) once the marker has passed it.
              style={{ visibility: i < passed ? 'visible' : 'hidden' }}
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                className="block w-full cursor-pointer uppercase"
                onClick={item === 'Quit game' ? quitGame : item === 'Accessibility' ? () => setAccessibility(true) : item === 'Operations guide' ? () => setGuide(true) : undefined}
              >
                <Redact as="span" className="trim-cap block leading-none" start={i < passed} delay={UNREDACT} ignoreView>
                  {item}
                </Redact>
              </motion.button>
            </li>
          ))}
        </ul>

        {/* MNST logo (129:870): 106 × 69.4, centred in a 202px band. */}
        <div className="flex h-[202px] shrink-0 flex-col items-center justify-center">
          <img
            ref={logoRef}
            data-keep
            src={high ? logoBeige : logo}
            alt="Make No Small Things"
            draggable={false}
            className="h-[69.405px] w-[106px] select-none"
          />
        </div>
      </motion.div>

      <AnimatePresence>{accessibility && <Accessibility onClose={() => setAccessibility(false)} />}</AnimatePresence>
      <AnimatePresence>{guide && <OperationsGuide onClose={() => setGuide(false)} />}</AnimatePresence>
    </section>
  )
}
