import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TOP_BAR } from './RoundStatus.tsx'
import askPaper from '../../assets/foil/ask-card.webp'
import conversation from '../../assets/booklet/conversation.png'
import conversationAccessible from '../../assets/booklet/conversation-accessible.png'
import waitingPaper from '../../assets/ask/waiting-card.webp'
import waitingMartini from '../../assets/ask/waiting-martini.webp'
import waitingMartiniBeige from '../../assets/ask/waiting-martini-beige.png'
import { useContrast, useLiveRed } from '../contrast.tsx'
import answerLips from '../../assets/ask/answer-lips.svg'
import answerLipsBeige from '../../assets/ask/answer-lips-beige.svg'
import answerLie from '../../assets/ask/answer-lie.svg'
import answerLieBeige from '../../assets/ask/answer-lie-beige.svg'

/**
 * Ask card "Go-to move" (Figma Card/Ask/Go-to-move, in "Player 1 (Ask)" 1299:2113).
 * 354 × 480 box, between the top bar and the tucked tactic card (see LIFT); the paper art (corners baked in) sits inside it at its
 * own aspect, as in Figma. The card's text is printed on it, so it's never redacted.
 *
 * It's dealt onto the table, like a card skimmed across from the dealer's side: it comes in from
 * off screen (top right), spinning, already low over the table. It touches down early and
 * slides the rest of the way on friction, slowing to a stop; the spin unwinds in the same
 * motion, square just as it stops.
 *
 * "Tap when complete" flips it over to its black back, "Awaiting rival action." (Figma "Player 1
 * (Desync)" 768:1966): the sync step, held until the other player has done their part. The
 * prototype has no other player, so it holds until the small "pst…click here" under it is tapped (a
 * demo control, not part of the design), then the card is swept off. "Oops, I’m not done yet"
 * on the back turns it face up again, for a tap made by mistake.
 *
 * `variant="answer"` (round 2, roles reversed): the Answer card instead (Figma Card/Answer/Lie, in
 * "Player 2 (Answer)" 97:9404): black card stock, the lips, "Answer your rival. Your instructions
 * are to;", LIE and the same "Tap when complete".
 */

const W = 354
const H = 480
const TACTIC_PEEK = 95 // px of the tucked tactic card showing at the bottom (half its 480, less STOW.below in FoilPack)
const TEXT_H = 26 // px: the two lines of AskInstruction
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
const FILL_HOLD = 0.22 // s: the tapped button shows filled red before the card flips over
const FLIP = { duration: 0.7, ease: [0.4, 0, 0.2, 1] as const, lift: 90 } // as the tactic card's flip; lift: px toward the camera

export function AskCard({
  variant = 'ask',
  demo = true,
  drop,
  delay = 0,
  lowered = false,
  onLanded,
  onComplete,
  onFlip,
  onSweep,
}: {
  variant?: 'ask' | 'answer'
  /** Show the "pst…click here" demo control while waiting (nowhere to go yet after round 2). */
  demo?: boolean
  drop: boolean
  /** Seconds after `drop` turns true before it starts to fall. */
  delay?: number
  /** The tactic card is raised over it: it slides down to the screen's centre, clear of the intro text. */
  lowered?: boolean
  onLanded?: () => void
  /** Called once the card has been swept off the table. */
  onComplete?: () => void
  /** Called as the card starts to flip: to its waiting side (true), or back to the question (false). */
  onFlip?: (waiting: boolean) => void
  /** The wait is over: called as the sweep starts. */
  onSweep?: () => void
}) {
  const liveRed = useLiveRed() // the Tap when complete label (Case File Beige in high contrast)
  const { high } = useContrast() // tapped: fills beige rather than red
  const onPaper = variant !== 'answer' // the question card is cream stock; the answer card is dark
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

  // Tapped: over to the waiting side, then (the other player done) swept off the table to the
  // left, picking up speed and a turn as it goes (the deal in reverse, out the other side).
  const [cleared, setCleared] = useState(false) // tapped: the button's filled
  const [waiting, setWaiting] = useState(false) // waiting side up
  const turn = useMotionValue(0) // the flip: 0 question side up, 180 waiting side up
  // Each tap starts a new run; going back, or leaving the screen (from the menu), ends it, so a
  // wait that was called off never carries on to the next screen.
  const run = useRef(0)
  const sweeping = useRef(false)
  const [sweepingState, setSweepingState] = useState(false)
  // Lets the wait go on: the "pst…click here" prompt calls it.
  const proceed = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      run.current++
    },
    [],
  )
  const flip = (over: boolean) => {
    setWaiting(over)
    onFlip?.(over)
    animate(z, [0, FLIP.lift, 0], { duration: FLIP.duration, ease: 'easeInOut' })
    return animate(turn, over ? 180 : 0, { duration: FLIP.duration, ease: FLIP.ease })
  }
  const complete = async () => {
    if (cleared) return
    const id = ++run.current
    const ended = () => run.current !== id
    setCleared(true)
    // The button fills red under the finger first, then the card turns over.
    await new Promise((r) => setTimeout(r, FILL_HOLD * 1000))
    if (ended()) return
    await flip(true)
    if (ended()) return
    await new Promise<void>((r) => (proceed.current = r))
    proceed.current = null
    if (ended()) return
    sweeping.current = true
    setSweepingState(true)
    onSweep?.()
    const sweep = { duration: CLEAR, ease: [0.55, 0, 0.85, 0.4] as const }
    animate(spin, -24, sweep)
    animate(y, 60, sweep)
    await animate(x, -560, sweep)
    if (!ended()) onComplete?.()
  }
  // "Oops, I’m not done yet": tapped complete by mistake. Calls off the wait and turns the question back up.
  const goBack = () => {
    if (!waiting || sweeping.current) return
    run.current++
    proceed.current = null
    setCleared(false)
    flip(false)
  }

  const completeButton = (
        <motion.button
          type="button"
          onClick={complete}
          whileTap={{ scale: 0.96 }}
          // Tapped: fills Commie Red, label in Case File Beige (the red CTA).
          initial={false}
          animate={
            !high
              ? cleared
                ? { backgroundColor: '#d70c3e', color: '#f0e1d4' }
                : { backgroundColor: 'rgba(215, 12, 62, 0)', color: liveRed }
              : onPaper // high contrast, on the cream question card: Black Tape
                ? cleared
                  ? { backgroundColor: '#1b1b1b', color: '#f0e1d4' }
                  : { backgroundColor: 'rgba(27, 27, 27, 0)', color: '#1b1b1b' }
                : cleared // high contrast, on the dark card: Case File Beige
                  ? { backgroundColor: '#f0e1d4', color: '#1b1b1b' }
                  : { backgroundColor: 'rgba(240, 225, 212, 0)', color: liveRed }
          }
          transition={{ duration: 0.12, ease: 'easeOut' }}
          className="relative flex w-full cursor-pointer items-center justify-center rounded-full border-3 border-commie-red p-[20px] font-display text-[16px] uppercase"
        >
          <span className="cta-label trim-cap leading-none">Tap when complete</span>
        </motion.button>
  )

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
        className="absolute text-commie-red"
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
          transformStyle: 'preserve-3d',
        }}
      >
        <motion.div className="absolute inset-0" style={{ rotateY: turn, transformStyle: 'preserve-3d' }}>
        {variant === 'answer' ? (
        <Face paper={waitingPaper} hidden={waiting}>
          <AnswerFace />
          {completeButton}
        </Face>
        ) : (
        <Face paper={askPaper} hidden={waiting} onPaper>
        <div className="relative flex w-[250px] flex-1 flex-col items-center justify-between">
          {/* The conversation illustration. The drawing sits halfway between the card's top edge and
              the eyebrow. (The file is blank for 14px above the drawing at this size, hence the
              negative margin.) */}
          <img src={high ? conversationAccessible : conversation} alt="" draggable={false} className="-mt-[14.5px] h-[162px] w-[121.5px] shrink-0 select-none" />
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
          {completeButton}
        </Face>
        )}
        {/* The back (I768:1970;725:1174). Figma's button there says "Tap to complete"; here it's the
            way back, so it's outlined, like the question side's. */}
        <Face back paper={waitingPaper} hidden={!waiting}>
          <p role="status" className="trim-cap relative w-[250px] font-serif text-[28px] leading-none font-bold">
            Awaiting rival action.
          </p>
          <img
            src={high ? waitingMartiniBeige : waitingMartini} // beigemartini in high contrast
            alt=""
            draggable={false}
            className="absolute top-1/2 left-1/2 h-[170px] w-[107.7px] -translate-x-1/2 -translate-y-1/2 select-none"
          />
          <motion.button
            type="button"
            onClick={goBack}
            whileTap={{ scale: 0.96 }}
            className="relative mt-auto flex w-full cursor-pointer items-center justify-center rounded-full border-3 border-commie-red p-[20px] font-display text-[16px] uppercase"
          >
            <span className="cta-label trim-cap leading-none">Oops, I’m not done yet</span>
          </motion.button>
        </Face>
        </motion.div>
      </motion.div>
    </div>
    {/* Demo control, not in the design: stands in for the rival finishing, so the wait goes on when
        whoever's driving the prototype says so. Under the "Hold tight…" line. */}
    <motion.button
      type="button"
      onClick={() => proceed.current?.()}
      className="absolute left-1/2 -translate-x-1/2 px-4 py-3 font-serif text-[8px] leading-none text-case-file-beige/60"
      style={{ top: `calc(50% + ${H / 2 + 132}px)`, pointerEvents: waiting && demo ? 'auto' : 'none' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: waiting && demo && !sweepingState ? 1 : 0 }}
      transition={waiting ? { duration: 0.4, delay: 0.6 } : { duration: 0.2 }}
      tabIndex={waiting ? 0 : -1}
    >
      pst…click here
    </motion.button>
    </div>
  )
}

/** One side of the card: its stock (with the card's shadow) and what's printed on it. */
function Face({
  paper,
  back = false,
  between = false,
  onPaper = false,
  hidden,
  children,
}: {
  paper: string
  back?: boolean
  /** Its contents spread top to bottom (as Figma's justify-between) rather than 42px apart. */
  between?: boolean
  hidden: boolean
  /** Cream card stock (the question card): its red print goes Black Tape in high contrast. */
  onPaper?: boolean
  children: ReactNode
}) {
  return (
    <div
      inert={hidden}
      className={`absolute inset-0 flex flex-col items-center p-[42px] ${onPaper ? 'on-paper' : ''} ${between ? 'justify-between' : 'gap-[42px]'} ${hidden ? 'pointer-events-none' : 'pointer-events-auto'}`}
      style={{
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: back ? 'rotateY(180deg)' : undefined,
      }}
    >
      <img
        src={paper}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full object-contain select-none"
        style={{ filter: SHADOW }}
      />
      {children}
    </div>
  )
}

/**
 * The line under the card, one for each side of it: "Slip this question…" and, while waiting, "Hold
 * tight…". 14px, 280px wide, broken into even lines. On the table, midway between the Ask card and
 * the tactic card tucked in at the bottom. Plain text (no marker reveal), as the raised tactic
 * card's intro: it fades in and out with `show`, so one gives way to the other as the card flips.
 */
export function AskInstruction({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <motion.div
      className="pointer-events-none absolute inset-x-0 flex items-center justify-center px-4 text-charcoal"
      style={{ top: `calc(50% + ${H / 2}px + ${LIFT})`, bottom: TACTIC_PEEK }}
      initial={{ opacity: 0 }}
      animate={{ opacity: show ? 1 : 0 }}
      transition={show ? { duration: 0.4, delay: 0.35 } : { duration: 0.25 }}
      aria-hidden={!show}
    >
      <p className="trim-cap w-[280px] text-center font-serif text-[15px] leading-[1.3] font-semibold text-balance">{children}</p>
    </motion.div>
  )
}

/**
 * The Answer card's print (I177:1161): the lips (80.5 × 44) over "Answer your rival. Your
 * instructions are to;" (Prelom semibold 16, 1.3, centred; Figma's "Anwer" corrected), then LIE
 * (151 × 62). Figma's "Remember your tactic agent." under LIE is left off (user, 2026-12-09).
 */
function AnswerFace() {
  const { high } = useContrast() // the lips and LIE in Case File Beige in high contrast
  // The lips at the top (as the question card's art); "Answer your rival…" grouped with LIE under
  // it, centred on the card (the face is the positioning box).
  return (
    <>
      <div className="relative flex w-[250px] flex-1 flex-col items-center">
        <img src={high ? answerLipsBeige : answerLips} alt="" draggable={false} className="h-[44px] w-[80.5px] shrink-0 select-none" />
      </div>
      <div className="absolute top-1/2 left-1/2 flex w-[250px] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[24px]">
        <p className="trim-cap text-center font-serif text-[16px] leading-[1.3] font-semibold">
          Answer your rival. Your
          <br />
          instructions are to;
        </p>
        <img src={high ? answerLieBeige : answerLie} alt="Lie" draggable={false} className="h-[62px] w-[151.4px] select-none" />
      </div>
    </>
  )
}
