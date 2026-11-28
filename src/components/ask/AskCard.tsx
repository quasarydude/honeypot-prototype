import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect } from 'react'
import askPaper from '../../assets/foil/ask-card.webp'
import lips from '../../assets/foil/lips.svg'

/**
 * Ask card "Go-to move" (Figma Card/Ask/Go-to-move, in "Player 1 (Ask)" 1299:2113).
 * 354 × 480 box, centred on the screen; the paper art (corners baked in) sits inside it at its
 * own aspect, as in Figma. The card's text is printed on it, so it's never redacted.
 *
 * It drops onto the table with the same fall as the handbook and the foil pack: from 700px
 * above, slightly askew and tipped so one edge lands first, a small bounce, then still.
 */

const W = 354
const H = 480
const FALL = 0.67
const SHADOW = 'drop-shadow(0 22px 18px rgba(0, 0, 0, 0.5))'

export function AskCard({
  drop,
  delay = 0,
  onLanded,
}: {
  drop: boolean
  /** Seconds after `drop` turns true before it starts to fall. */
  delay?: number
  onLanded?: () => void
}) {
  const z = useMotionValue(700)
  const spin = useMotionValue(-9)
  const tip = useMotionValue(12)
  const opacity = useMotionValue(0)
  const rotate = useTransform(spin, (s) => s)

  useEffect(() => {
    if (!drop) return
    let cancelled = false
    ;(async () => {
      await new Promise((r) => setTimeout(r, delay * 1000))
      if (cancelled) return
      animate(opacity, 1, { duration: 0.12 })
      animate(spin, [-9, -2, 0], { duration: FALL * 0.9, times: [0, 0.55, 1], ease: 'easeOut' })
      animate(tip, [12, 0, -3, 0], { duration: FALL * 0.95, times: [0, 0.5, 0.7, 1], ease: 'easeOut' })
      await animate(z, [700, 0, 26, 0, 6, 0], {
        duration: FALL,
        times: [0, 0.46, 0.62, 0.77, 0.89, 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      })
      if (!cancelled) onLanded?.()
    })()
    return () => {
      cancelled = true
    }
  }, [drop]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // Anchor at the screen centre; perspective on the anchor itself so the fall reads in 3D.
    <div
      className="pointer-events-none absolute"
      style={{ left: '50%', top: '50%', width: 0, height: 0, perspective: 1100, perspectiveOrigin: '0 0' }}
    >
      <motion.div
        className="pointer-events-auto absolute flex flex-col items-center gap-[42px] p-[42px] text-commie-red"
        style={{
          left: -W / 2,
          top: -H / 2,
          width: W,
          height: H,
          z,
          rotate,
          rotateX: tip,
          opacity,
          visibility: drop ? 'visible' : 'hidden',
        }}
      >
        <img
          src={askPaper}
          alt=""
          draggable={false}
          className="absolute inset-0 size-full object-contain select-none"
          style={{ filter: SHADOW }}
        />
        <div className="relative flex w-[250px] flex-1 flex-col items-center justify-between">
          <div className="flex flex-col items-center gap-[24px] p-[7px]">
            <img src={lips} alt="" draggable={false} className="h-[44px] w-[80.5px] select-none" />
            <p className="trim-cap text-center font-serif text-[16px] leading-[1.3] font-semibold">
              Slip this into
              <br />
              the conversation
            </p>
          </div>
          {/* Hanging punctuation: the first line is pulled back by the opening quote's width
              (0.52em in Prelom Bold), so the quote sits in the margin and the words align. */}
          <p className="trim-cap w-[250px] -indent-[0.52em] font-serif text-[28px] leading-none font-bold">
            “What’s your <span className="whitespace-nowrap">go–to</span> move when you want attention?”
          </p>
        </div>
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          className="relative flex w-full cursor-pointer items-center justify-center rounded-full border-3 border-commie-red p-[20px] font-display text-[16px] uppercase"
        >
          <span className="cta-label trim-cap leading-none">Tap when complete</span>
        </motion.button>
      </motion.div>
    </div>
  )
}

/**
 * Round counter (Figma Frame 146): five 40px circles, 16px apart, the current round in
 * Commie Red. They pop in one after another; the current round lands with a little extra bounce.
 */
export function RoundCounter({ show, away = false, round = 1 }: { show: boolean; away?: boolean; round?: number }) {
  return (
    // `away`: stepped aside (faded) while the tactic card is raised and its intro text is up.
    <motion.div
      className="pointer-events-none absolute inset-x-0 z-10 flex justify-center gap-[16px] top-[calc(max(24px,env(safe-area-inset-top))+86px)]"
      animate={{ opacity: away ? 0 : 1 }}
      transition={{ duration: 0.3, delay: away ? 0 : 0.25 }}
    >
      {[1, 2, 3, 4, 5].map((n, i) => {
        const current = n === round
        return (
          <motion.div
            key={n}
            className={`flex size-[40px] items-center justify-center rounded-full font-display text-[12px] ${
              current ? 'bg-commie-red text-black-tape' : 'bg-black-tape text-commie-red'
            }`}
            initial={{ opacity: 0, scale: 0.4, y: -10 }}
            animate={show ? { opacity: 1, scale: 1, y: 0 } : undefined}
            transition={{
              delay: i * 0.07,
              type: 'spring',
              stiffness: current ? 420 : 520,
              damping: current ? 14 : 26,
              opacity: { duration: 0.2, delay: i * 0.07 },
            }}
          >
            <span className="trim-cap leading-none">{n}</span>
          </motion.div>
        )
      })}
    </motion.div>
  )
}
