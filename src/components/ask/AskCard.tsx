import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useState } from 'react'
import { TOP_BAR } from './RoundStatus.tsx'
import askPaper from '../../assets/foil/ask-card.webp'
import conversation from '../../assets/booklet/conversation.png'
import { Redact } from '../Redact.tsx'

/**
 * Ask card "Go-to move" (Figma Card/Ask/Go-to-move, in "Player 1 (Ask)" 1299:2113).
 * 354 × 480 box, between the top bar and the tucked tactic card (see LIFT); the paper art (corners baked in) sits inside it at its
 * own aspect, as in Figma. The card's text is printed on it, so it's never redacted.
 *
 * It's dealt onto the table, like a card skimmed across from the dealer's side: it comes in from
 * off screen (top right), spinning, already low over the table. It touches down early and
 * slides the rest of the way on friction, slowing to a stop; the spin unwinds in the same
 * motion, square just as it stops.
 */

const W = 354
const H = 480
const TACTIC_PEEK = 95 // px of the tucked tactic card showing at the bottom (half its 480, less STOW.below in FoilPack)
const TEXT_H = 25 // px: the two lines of AskInstruction
/**
 * How far the card sits above the screen's centre (a share of the screen's height, plus px), so
 * the three gaps are equal: top bar → card → instruction → tucked tactic card.
 */
const LIFT = `(-100% / 6 + ${(H / 2 - TEXT_H - TACTIC_PEEK) / 3}px + ${TOP_BAR} * 2 / 3)`
const DEAL = 0.9 // s: from off screen to rest
const FROM = { x: 560, y: -300, spin: 32 } // off screen, top right (screen is 402 wide)
const FRICTION = [0.12, 0.8, 0.22, 1] as const // fast off the hand, a long glide to a stop
const SHADOW = 'drop-shadow(0 22px 18px rgba(0, 0, 0, 0.5))'

const CLEAR = 0.5 // s: "Tap when complete" — the card is swept off to the left
const FILL_HOLD = 0.22 // s: the tapped button shows filled red before the card is swept away

export function AskCard({
  drop,
  delay = 0,
  lowered = false,
  onLanded,
  onComplete,
  onSweep,
}: {
  drop: boolean
  /** Seconds after `drop` turns true before it starts to fall. */
  delay?: number
  /** The tactic card is raised over it: it slides down to the screen's centre, clear of the intro text. */
  lowered?: boolean
  onLanded?: () => void
  /** "Tap when complete": called once the card has been swept off the table. */
  onComplete?: () => void
  /** "Tap when complete": called as the sweep starts. */
  onSweep?: () => void
}) {
  const x = useMotionValue(FROM.x)
  const y = useMotionValue(FROM.y)
  const z = useMotionValue(40)
  const spin = useMotionValue(FROM.spin)
  const tip = useMotionValue(6)
  const rotate = useTransform(spin, (s) => s)

  useEffect(() => {
    if (!drop) return
    let cancelled = false
    ;(async () => {
      await new Promise((r) => setTimeout(r, delay * 1000))
      if (cancelled) return
      // Skimming in low, it touches down early (a tiny skip), then glides flat.
      animate(z, [40, 0, 5, 0], { duration: DEAL * 0.4, times: [0, 0.55, 0.75, 1], ease: ['easeIn', 'easeOut', 'easeIn'] })
      animate(tip, [6, 0, -1.5, 0], { duration: DEAL * 0.5, times: [0, 0.45, 0.7, 1], ease: 'easeOut' })
      // The spin rides the same glide, so it squares up exactly as it comes to rest.
      animate(spin, 0, { duration: DEAL, ease: FRICTION })
      animate(y, 0, { duration: DEAL, ease: FRICTION })
      await animate(x, 0, { duration: DEAL, ease: FRICTION })
      if (!cancelled) onLanded?.()
    })()
    return () => {
      cancelled = true
    }
  }, [drop]) // eslint-disable-line react-hooks/exhaustive-deps

  // Done with: swept off the table to the left, picking up speed and a turn as it goes (the
  // deal in reverse, out the other side).
  const [cleared, setCleared] = useState(false)
  const complete = async () => {
    if (cleared) return
    setCleared(true)
    // The button fills red under the finger first, then the card goes.
    await new Promise((r) => setTimeout(r, FILL_HOLD * 1000))
    onSweep?.()
    const sweep = { duration: CLEAR, ease: [0.55, 0, 0.85, 0.4] as const }
    animate(spin, -24, sweep)
    animate(y, 60, sweep)
    await animate(x, -560, sweep)
    onComplete?.()
  }

  return (
    // Screen-sized, so LIFT's percentage is of the screen's height.
    <div
      className="pointer-events-none absolute inset-0 transition-transform duration-600 ease-[cubic-bezier(0.4,0,0.2,1)]"
      style={{ transform: `translateY(${lowered ? '0%' : `calc(${LIFT})`})` }}
    >
    {/* Anchor at the centre; perspective on the anchor itself so the deal reads in 3D. */}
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
          x,
          y,
          z,
          rotate,
          rotateX: tip,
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
          {/* The conversation illustration. The drawing sits halfway between the card's top edge and
              the eyebrow. (The file is blank for 14px above the drawing at this size, hence the
              negative margin.) */}
          <img src={conversation} alt="" draggable={false} className="-mt-[14.5px] h-[162px] w-[121.5px] shrink-0 select-none" />
          {/* Eyebrow and question, styled and spaced as the tactic card's "INSTRUCTIONS,". */}
          <div className="flex w-[250px] flex-col gap-[16px] leading-none">
            <p className="trim-cap font-serif text-[14px] font-medium">QUESTION THEM</p>
            {/* Hanging punctuation: the first line is pulled back by the opening quote's width
                (0.52em in Prelom Bold), so the quote sits in the margin and the words align. */}
            <p className="trim-cap -indent-[0.52em] font-serif text-[28px] font-bold">
              “What’s your <span className="whitespace-nowrap">go–to</span> move when you want attention?”
            </p>
          </div>
        </div>
        <motion.button
          type="button"
          onClick={complete}
          whileTap={{ scale: 0.96 }}
          // Tapped: fills Commie Red, label in Case File Beige (the red CTA).
          initial={false}
          animate={cleared ? { backgroundColor: '#d70c3e', color: '#f0e1d4' } : { backgroundColor: 'rgba(215, 12, 62, 0)', color: '#d70c3e' }}
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className="relative flex w-full cursor-pointer items-center justify-center rounded-full border-3 border-commie-red p-[20px] font-display text-[16px] uppercase"
        >
          <span className="cta-label trim-cap leading-none">Tap when complete</span>
        </motion.button>
      </motion.div>
    </div>
    </div>
  )
}

/**
 * "Slip this question into the conversation. Don’t forget your tactic.": 12px, 240px wide
 * so it breaks into its two most even lines. On the table, midway between the Ask card and the
 * tactic card tucked in at the bottom. Un-redacts once the Ask card has landed (`show`), and
 * fades out while the tactic card is raised or once the Ask card is swept off (`away`).
 */
export function AskInstruction({ show, away }: { show: boolean; away: boolean }) {
  if (!show) return null
  return (
    <motion.div
      className="pointer-events-none absolute inset-x-0 flex items-center justify-center px-4 text-case-file-beige"
      style={{ top: `calc(50% + ${H / 2}px + ${LIFT})`, bottom: TACTIC_PEEK }}
      initial={{ opacity: 0 }}
      animate={{ opacity: away ? 0 : 1 }}
      transition={{ duration: 0.25 }}
    >
      <Redact as="p" className="trim-cap w-[240px] text-center font-serif text-[12px] leading-[1.3] font-semibold" delay={0.3} ignoreView>
        Slip this question into the conversation. Don’t forget your tactic.
      </Redact>
    </motion.div>
  )
}
