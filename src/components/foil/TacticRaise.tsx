import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CARD_H, CARD_W, TacticCard } from './TacticCard.tsx'

/**
 * Raised tactic card (159:598): intro text in the top band (Frame 88: y 42–206, centred), set as
 * the Ask screen's "Slip this question…" (15px, centred, 280px wide), plain text (user,
 * 2026-11-25); fades away when the card goes back down. `opens` gives each raise a fresh fade.
 */
export function RaisedTacticIntro({ raised, opens }: { raised: boolean; opens: number }) {
  return (
    <AnimatePresence>
      {raised && (
        <motion.div
          key={opens}
          className="pointer-events-none absolute inset-x-0 z-20 flex h-[164px] items-center justify-center px-6 top-[max(42px,env(safe-area-inset-top))]"
          // Plain text (no marker reveal): fades in as the card arrives, out as it leaves.
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.4, delay: 0.35 } }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
        >
          <p className="trim-cap w-[280px] text-center font-serif text-[15px] leading-[1.3] font-semibold text-balance text-charcoal">
            Use your tactics in conversation, when you’re drawing out intel, or even when things drift a little… deeper.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Close (746:4511): 50px Black Tape circle with a beige ×, 327px below the screen's centre (in
 * step with the card). Sends the card back down.
 */
export function PutAwayButton({ raised, onClose }: { raised: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {raised && (
        <motion.button
          type="button"
          aria-label="Put the tactic card away"
          className="absolute top-[calc(50%+327px)] left-[calc(50%-25px)] z-20 flex size-[50px] cursor-pointer items-center justify-center rounded-full bg-black-tape"
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1, transition: { delay: 0.4, type: 'spring', stiffness: 500, damping: 22 } }}
          exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
          whileTap={{ scale: 0.9 }}
          onClick={onClose}
        >
          <span className="absolute h-[2px] w-[17px] rotate-45 bg-case-file-beige" />
          <span className="absolute h-[2px] w-[17px] -rotate-45 bg-case-file-beige" />
        </motion.button>
      )}
    </AnimatePresence>
  )
}

/** As FoilPack's STOW and RAISE: tucked mostly below the screen, turned 2°; raised over the card. */
const TUCK = { x: -7, below: 145, turn: 2, out: 140 }
const RAISE = { x: 17, y: 40 }

/**
 * The tactic card on its own, for rounds after the first (the foil pack is long gone): it slides
 * up into its tucked spot at the bottom, a tap raises it over the round's card (where a tap flips
 * it), and `away` slides it off the screen. Same places, turn and timing as in FoilPack.
 */
export function TuckedTactic({
  show,
  raised,
  away = false,
  onRaise,
}: {
  /** Slid up into view (otherwise it waits just below the screen). */
  show: boolean
  raised: boolean
  away?: boolean
  onRaise: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [screenH, setScreenH] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const measure = () => setScreenH(el.clientHeight)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const [flipped, setFlipped] = useState(false)
  useEffect(() => {
    if (!raised) setFlipped(false) // turns face up again on the way down
  }, [raised])
  const [resting, setResting] = useState(false)

  const tucked = { x: TUCK.x, y: screenH / 2 + TUCK.below }
  const place = raised
    ? { x: RAISE.x, y: RAISE.y }
    : show && !away
      ? tucked
      : { x: tucked.x, y: tucked.y + TUCK.out }
  const x = useMotionValue(place.x)
  const y = useMotionValue(place.y)
  const placed = useRef(false)
  useEffect(() => {
    if (!screenH) return
    // The first real place (once the screen is measured) is taken at once: animating there from
    // the unmeasured guess slid the card across the screen as round 2 opened.
    if (!placed.current) {
      placed.current = true
      x.set(place.x)
      y.set(place.y)
      return
    }
    setResting(false)
    const ease = raised || resting ? ([0.4, 0, 0.2, 1] as const) : ([0.6, 0, 0.2, 1] as const)
    animate(x, place.x, { duration: 0.6, ease })
    const run = animate(y, place.y, { duration: raised ? 0.6 : 0.75, ease })
    run.then(() => setResting(true))
    return () => run.stop()
  }, [place.x, place.y, screenH]) // eslint-disable-line react-hooks/exhaustive-deps

  const tappable = raised || (show && !away && resting)
  return (
    <div ref={ref} className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-0" style={{ visibility: screenH ? 'visible' : 'hidden' }}>
      <motion.button
        type="button"
        aria-label={raised ? (flipped ? 'Show the front of the card' : 'Flip the card') : 'Show your tactic'}
        disabled={!tappable}
        className={`absolute ${tappable ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}`}
        style={{ left: -CARD_W / 2, top: -CARD_H / 2, width: CARD_W, height: CARD_H, x, y, rotate: TUCK.turn, perspective: 1100 }}
        whileTap={tappable ? { scale: 0.98 } : undefined}
        onClick={raised ? () => setFlipped((f) => !f) : onRaise}
      >
        <TacticCard flipped={flipped} labelled />
      </motion.button>
    </div>
  )
}
