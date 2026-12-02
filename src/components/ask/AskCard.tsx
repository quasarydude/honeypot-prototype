import { animate, motion, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useRoundResults, type RoundResult } from './rounds.ts'
import askPaper from '../../assets/foil/ask-card.webp'
import lips from '../../assets/foil/lips.svg'

/**
 * Ask card "Go-to move" (Figma Card/Ask/Go-to-move, in "Player 1 (Ask)" 1299:2113).
 * 354 × 480 box, centred on the screen; the paper art (corners baked in) sits inside it at its
 * own aspect, as in Figma. The card's text is printed on it, so it's never redacted.
 *
 * It's slid across the table under someone's finger (the finger isn't shown), pushed in front of
 * the player to get their attention, theatrically: flat on the table the whole way, it's pushed
 * in from the far side (top), pivoting a little because the finger is off-centre; the finger
 * pauses on it for a beat, then gives it one last exaggerated shove into place, where it stops
 * dead under the pressure (a tiny squash and skid), square.
 */

const W = 354
const H = 480
const FROM = { x: 70, y: -760, spin: 14 } // off screen, across the table (top), a little right
const PUSH = { to: { x: 6, y: -46, spin: 4 }, duration: 0.62, ease: [0.45, 0, 0.2, 1] as const } // the steady push in
const BEAT = 0.16 // s: the finger rests on it, a breath before the flourish
const SHOVE = { duration: 0.3, ease: [0.25, 0, 0, 1] as const } // the last dramatic push: snaps in, stops dead
const SHADOW = 'drop-shadow(0 10px 12px rgba(0, 0, 0, 0.45))' // flat on the table

const CLEAR = 0.5 // s: "Tap when complete" — the card is swept off to the left
const FILL_HOLD = 0.22 // s: the tapped button shows filled red before the card is swept away

export function AskCard({
  drop,
  delay = 0,
  onLanded,
  onComplete,
  onSweep,
}: {
  drop: boolean
  /** Seconds after `drop` turns true before it starts to fall. */
  delay?: number
  onLanded?: () => void
  /** "Tap when complete": called once the card has been swept off the table. */
  onComplete?: () => void
  /** "Tap when complete": called as the sweep starts. */
  onSweep?: () => void
}) {
  const x = useMotionValue(FROM.x)
  const y = useMotionValue(FROM.y)
  const z = useMotionValue(0) // flat on the table throughout
  const spin = useMotionValue(FROM.spin)
  const tip = useMotionValue(0)
  const scale = useMotionValue(1)
  const rotate = useTransform(spin, (s) => s)

  useEffect(() => {
    if (!drop) return
    let cancelled = false
    ;(async () => {
      await new Promise((r) => setTimeout(r, delay * 1000))
      if (cancelled) return
      // 1. Pushed in from across the table, the finger steady (eases in and settles).
      animate(spin, PUSH.to.spin, { duration: PUSH.duration, ease: PUSH.ease })
      animate(x, PUSH.to.x, { duration: PUSH.duration, ease: PUSH.ease })
      await animate(y, PUSH.to.y, { duration: PUSH.duration, ease: PUSH.ease })
      if (cancelled) return
      // 2. The finger holds it there for a beat…
      await new Promise((r) => setTimeout(r, BEAT * 1000))
      if (cancelled) return
      // 3. …then the flourish: one last firm shove right in front of the player. It stops dead
      //    under the finger's pressure (a hair of squash, the far edge pressed down), and the
      //    off-centre push swings it a touch past square before it settles.
      animate(scale, [1, 0.985, 1], { duration: SHOVE.duration + 0.2, times: [0, 0.5, 1], ease: 'easeOut' })
      animate(tip, [0, -2.5, 0], { duration: SHOVE.duration + 0.2, times: [0, 0.45, 1], ease: 'easeOut' })
      animate(spin, [PUSH.to.spin, -1.4, 0], { duration: SHOVE.duration + 0.22, times: [0, 0.6, 1], ease: ['easeOut', 'easeInOut'] })
      animate(x, 0, SHOVE)
      await animate(y, 0, SHOVE)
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
          x,
          y,
          z,
          rotate,
          rotateX: tip,
          scale,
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
  )
}

/**
 * Round counter (Figma Frame 146): five 40px circles, 16px apart. It stays up from the moment
 * it's introduced (the Ask screen) and carries on to the next screens.
 *   - Upcoming rounds: Black Tape discs (Case File Beige over the book), Commie Red numbers.
 *   - The active round: a Commie Red ring (stroke).
 *   - Decided rounds: marked in Commie Red marker, drawn on by hand: a loss is scribbled out
 *     (redacted), a win gets a tick.
 * They pop in one after another the first time (`show`); `instant` shows them already up.
 */
export function RoundCounter({
  show,
  away = false,
  round = 1,
  instant = false,
  markDelay = 0,
  overBook = false,
}: {
  show: boolean
  away?: boolean
  round?: number
  /** Already introduced (a later screen): up from the start, no pop-in. */
  instant?: boolean
  /** Seconds to wait before drawing a newly decided round's mark. */
  markDelay?: number
  /**
   * Over the book: each upcoming round's disc turns Case File Beige while white paper is right
   * underneath it (and stays Black Tape over the black cover or the table). Book faces mark
   * themselves `data-face="paper" | "black"` and must be hit-testable.
   */
  overBook?: boolean
}) {
  const results = useRoundResults()
  const discs = useRef<(HTMLDivElement | null)[]>([])
  const onPaper = usePaperUnder(discs, overBook)
  return (
    // `away`: stepped aside (faded) while the tactic card is raised and its intro text is up.
    <motion.div
      className="pointer-events-none absolute inset-x-0 z-10 flex justify-center gap-[16px] top-[calc(max(24px,env(safe-area-inset-top))+86px)]"
      initial={false}
      animate={{ opacity: away ? 0 : 1 }}
      transition={{ duration: 0.3, delay: away ? 0 : 0.25 }}
    >
      {[1, 2, 3, 4, 5].map((n, i) => {
        const current = n === round
        const result = results[n]
        const ring = current || result
        return (
          <motion.div
            key={n}
            className={`relative flex size-[40px] items-center justify-center rounded-full font-display text-[12px] text-commie-red ${
              ring ? 'border-2 border-commie-red' : ''
            }`}
            ref={(el) => void (discs.current[i] = el)}
            initial={instant ? { backgroundColor: ring ? TRANSPARENT : BLACK_TAPE } : { opacity: 0, scale: 0.4, y: -10, backgroundColor: ring ? TRANSPARENT : BLACK_TAPE }}
            animate={{
              ...(show ? { opacity: 1, scale: 1, y: 0 } : {}),
              backgroundColor: ring ? TRANSPARENT : onPaper[i] ? CASE_FILE_BEIGE : BLACK_TAPE,
            }}
            transition={{
              backgroundColor: { duration: 0.18, ease: 'easeOut' },
              delay: i * 0.07,
              type: 'spring',
              stiffness: current ? 420 : 520,
              damping: current ? 14 : 26,
              opacity: { duration: 0.2, delay: i * 0.07 },
            }}
          >
            <span className="trim-cap leading-none">{n}</span>
            {result && <Mark result={result} delay={markDelay} />}
          </motion.div>
        )
      })}
    </motion.div>
  )
}

const BLACK_TAPE = '#1b1b1b'
const CASE_FILE_BEIGE = '#f0e1d4'
const TRANSPARENT = 'rgba(27, 27, 27, 0)'

/**
 * For each disc: is white paper right under its centre? Hit-tests the book beneath each frame
 * (the discs themselves don't take pointer events), until the answer has held steady for a
 * second (the book has finished opening).
 */
function usePaperUnder(discs: React.RefObject<(HTMLDivElement | null)[]>, enabled: boolean) {
  const [paper, setPaper] = useState<boolean[]>([false, false, false, false, false])
  useEffect(() => {
    if (!enabled) return
    let raf = 0
    let last = ''
    let steadySince = performance.now()
    const check = (t: number) => {
      const now = discs.current.map((el) => {
        if (!el) return false
        const r = el.getBoundingClientRect()
        const hit = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)
        const face = hit.map((h) => h.closest('[data-face]')).find(Boolean)
        return face?.getAttribute('data-face') === 'paper'
      })
      const key = now.join()
      if (key !== last) {
        last = key
        steadySince = t
        setPaper(now)
      }
      if (t - steadySince < 1000 || !now.every(Boolean)) raf = requestAnimationFrame(check)
    }
    raf = requestAnimationFrame(check)
    return () => cancelAnimationFrame(raf)
  }, [enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  return paper
}

// Marks are drawn in a 56px box over the 40px circle (centre 28, 28), so they can run a little
// past its edge. Each is generated from its round's seed: no two are alike.

/** Small seeded random generator (mulberry32). */
function seeded(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
type P = { x: number; y: number }
const f1 = (n: number) => n.toFixed(1)

/**
 * Loss: the circle scribbled out, back and forth, the way you'd black out a word. 6–8 strokes at a
 * slant that varies, each stroke's ends wandering just past the circle, a little heavier or lighter.
 */
function scribble(rnd: () => number) {
  const passes = 6 + Math.floor(rnd() * 3) // strokes across
  const slant = (-8 - rnd() * 14) * (Math.PI / 180)
  const cos = Math.cos(slant)
  const sin = Math.sin(slant)
  const pts: P[] = []
  for (let i = 0; i <= passes; i++) {
    // Down the circle, alternately left and right, just past its edge.
    const t = i / passes
    const v = -16 + t * 32 + (rnd() - 0.5) * 2.5
    const reach = Math.sqrt(Math.max(0, 20 * 20 - v * v)) + rnd() * 3.5
    const u = (i % 2 ? 1 : -1) * reach
    pts.push({ x: 28 + u * cos - v * sin, y: 28 + u * sin + v * cos })
  }
  // Rounded turns: each corner eased with a quadratic through the corner point.
  let d = `M${f1(pts[0].x)},${f1(pts[0].y)}`
  for (let i = 1; i < pts.length - 1; i++) {
    const m = { x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2 }
    d += ` Q${f1(pts[i].x)},${f1(pts[i].y)} ${f1(m.x)},${f1(m.y)}`
  }
  d += ` L${f1(pts[pts.length - 1].x)},${f1(pts[pts.length - 1].y)}`
  return { d, width: 3.6 + rnd() * 1.2 }
}

/**
 * Win: a tick, inside the circle, as a felt-tip stroke: it starts fine, swells through the
 * turn and tapers off to a point at the end of the flick. Its shape, size and angle vary.
 * Returns the filled outline, plus its centre line (to draw it on along).
 */
function tick(rnd: () => number) {
  const s = 0.85 + rnd() * 0.2
  const turn = (-8 + rnd() * 16) * (Math.PI / 180)
  const j = () => (rnd() - 0.5) * 2.4
  // Centre line: short stroke in, the turn, the long flick up (in a ~24px box, centred).
  const raw: P[] = [
    { x: -10 + j(), y: 1 + j() },
    { x: -3 + j() * 0.5, y: 8 + j() * 0.5 },
    { x: 11 + j(), y: -10 + j() },
  ]
  const at = (p: P): P => ({
    x: 28 + s * (p.x * Math.cos(turn) - p.y * Math.sin(turn)),
    y: 29 + s * (p.x * Math.sin(turn) + p.y * Math.cos(turn)),
  })
  const [a, b, c] = raw.map(at)
  // Sample the centre line: a → b straight-ish, round the turn, b → c with a slight bow.
  const line: P[] = []
  const bow = (rnd() - 0.3) * 3
  const N1 = 8
  const N2 = 16
  for (let i = 0; i <= N1; i++) {
    const t = i / N1
    line.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  }
  const nx = -(c.y - b.y)
  const ny = c.x - b.x
  const nl = Math.hypot(nx, ny) || 1
  for (let i = 1; i <= N2; i++) {
    const t = i / N2
    const k = Math.sin(t * Math.PI) * bow
    line.push({ x: b.x + (c.x - b.x) * t + (nx / nl) * k, y: b.y + (c.y - b.y) * t + (ny / nl) * k })
  }
  // Width along the stroke: fine start, full through the turn, a long taper to nothing.
  const max = 4.2 + rnd() * 1.2
  const total = line.length - 1
  const turnAt = N1 / total
  const width = (t: number) =>
    t < turnAt ? max * (0.35 + 0.65 * Math.sin((t / turnAt) * Math.PI * 0.5)) : max * Math.pow(1 - (t - turnAt) / (1 - turnAt), 0.85) + 0.2
  const left: P[] = []
  const right: P[] = []
  for (let i = 0; i <= total; i++) {
    const p = line[i]
    const q = line[Math.min(total, i + 1)]
    const o = line[Math.max(0, i - 1)]
    const dx = q.x - o.x
    const dy = q.y - o.y
    const l = Math.hypot(dx, dy) || 1
    const w = width(i / total) / 2
    left.push({ x: p.x - (dy / l) * w, y: p.y + (dx / l) * w })
    right.push({ x: p.x + (dy / l) * w, y: p.y - (dx / l) * w })
  }
  const outline = [...left, ...right.reverse()]
  const shape = 'M' + outline.map((p) => `${f1(p.x)},${f1(p.y)}`).join(' L') + ' Z'
  const centre = 'M' + line.map((p) => `${f1(p.x)},${f1(p.y)}`).join(' L')
  return { shape, centre }
}

/** A round's result, drawn on in Commie Red marker (a slightly rough, inky stroke). */
function Mark({ result, delay }: { result: RoundResult; delay: number }) {
  const loss = result.outcome === 'loss'
  const id = useId().replace(/:/g, '')
  const art = useMemo(() => {
    const rnd = seeded(result.seed)
    return loss ? { kind: 'loss' as const, ...scribble(rnd) } : { kind: 'win' as const, ...tick(rnd) }
  }, [result.seed, loss])
  const draw = {
    pathLength: { delay, duration: loss ? 0.65 : 0.3, ease: (loss ? [0.3, 0, 0.6, 1] : [0.55, 0, 0.35, 1]) as [number, number, number, number] },
    opacity: { delay, duration: 0.01 },
  }
  return (
    <svg aria-hidden className="pointer-events-none absolute -inset-[8px] overflow-visible" width={56} height={56} viewBox="0 0 56 56">
      <defs>
        {/* Marker edge: the stroke's edge roughened a touch, like felt tip on paper. */}
        <filter id={`${id}-ink`} x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={result.seed % 1000} />
          <feDisplacementMap in="SourceGraphic" scale={loss ? 2.2 : 1.1} />
        </filter>
        {art.kind === 'win' && (
          // The tick is a filled (tapered) shape, so it's drawn on through a mask: a wide stroke
          // along its centre line, growing from start to end.
          <mask id={`${id}-draw`} maskUnits="userSpaceOnUse" x="0" y="0" width="56" height="56">
            <motion.path
              d={art.centre}
              fill="none"
              stroke="white"
              strokeWidth={9}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={draw}
            />
          </mask>
        )}
      </defs>
      {art.kind === 'loss' ? (
        <motion.path
          d={art.d}
          fill="none"
          stroke="#d70c3e"
          strokeWidth={art.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={`url(#${id}-ink)`}
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={draw}
        />
      ) : (
        <g mask={`url(#${id}-draw)`}>
          <path d={art.shape} fill="#d70c3e" filter={`url(#${id}-ink)`} />
        </g>
      )}
    </svg>
  )
}
