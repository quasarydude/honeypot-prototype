import { motion, useInView, useReducedMotion } from 'motion/react'
import {
  createElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ElementType,
  type ReactNode,
} from 'react'

/**
 * Redaction reveal — the house text animation for Honeypot.
 *
 * Every line of text starts covered by a wet-marker bar in the text's own colour. Each bar
 * is slightly oversized and tilted at its own angle, as if struck through in a hurry, then
 * retracts right → left, line by line, to reveal the copy underneath.
 *
 * Use it for all live text EXCEPT calls to action (button labels stay unredacted):
 *   <Redact as="p" className="…" delay={0.4}>A two-player storytelling game…</Redact>
 *
 * - The bar takes `currentColor`, so it always matches the text it covers.
 * - Lines are measured after fonts load, so wrapped paragraphs get one bar per line.
 * - Triggers when the text scrolls into view (once), after `delay` seconds.
 * - With "reduce motion" turned on, text is shown with no bars.
 * - Bars only animate `transform` (compositor-only), so it stays smooth on phones.
 */

// Keep it quick: a whole 3-line paragraph is revealed in ~0.45s.
const LINE_DURATION = 0.26
const LINE_STAGGER = 0.07
// Steepest tilt (degrees) any bar can have; long lines are limited further.
const MAX_ANGLE = 3
// Px the bar extends above the tallest letter and below the lowest descender.
const INK_PAD = 1.5

let ctxCache: CanvasRenderingContext2D | null = null
const measureCtx = () => (ctxCache ??= document.createElement('canvas').getContext('2d')!)

// Add ?redacted to the URL to hold every bar in place (for reviewing the marker shapes).
const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('redacted')

type Props = {
  children: string
  as?: ElementType
  className?: string
  /** Seconds to wait (after coming into view) before the first bar lifts. */
  delay?: number
  /** Which way the reveal travels. Right → left is the house default. */
  direction?: Direction
  /** Seconds between one line's bar lifting and the next (multi-line text). */
  stagger?: number
  /** Hold the bars until this turns true (e.g. until a camera move finishes). `delay` counts from then. */
  start?: boolean
  /**
   * Don't wait for the text to scroll into view; rely on `start` alone. For text inside 3D
   * scenes, where the browser's in-view check sees clipped page slices and can't be trusted.
   */
  ignoreView?: boolean
  /**
   * Redact the text again: the bars are drawn back on, left to right, line by line. Calls
   * `onHidden` once every line is covered (e.g. to swap in new text).
   */
  hide?: boolean
  onHidden?: () => void
}

/** 'rtl': the bar retracts from its right end (default). 'ltr': from its left end. */
type Direction = 'rtl' | 'ltr'

export function Redact({
  children: text,
  as = 'span',
  className,
  delay = 0,
  direction = 'rtl',
  stagger = LINE_STAGGER,
  start = true,
  ignoreView = false,
  hide = false,
  onHidden,
}: Props) {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const reduceMotion = useReducedMotion()
  const [lines, setLines] = useState<string[] | null>(null)
  const [fontsIn, setFontsIn] = useState(false) // bumps a re-measure once late fonts arrive
  const [done, setDone] = useState(false)
  // After the reveal the text keeps its exact line layout (see below) until the width changes.
  const [resized, setResized] = useState(false)
  useEffect(() => {
    if (!done) return
    const width = window.innerWidth
    const onResize = () => {
      if (window.innerWidth !== width) setResized(true)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [done])

  // Reduced motion: nothing to animate, so "covered" is immediate.
  useEffect(() => {
    if (hide && reduceMotion) onHidden?.()
  }, [hide, reduceMotion]) // eslint-disable-line react-hooks/exhaustive-deps

  // Split the text into the lines the browser actually wraps it into.
  useLayoutEffect(() => {
    if (reduceMotion || done) return
    let cancelled = false
    const measure = () => {
      const el = ref.current
      if (!el || cancelled) return
      const words = Array.from(el.querySelectorAll<HTMLElement>('[data-word]'))
      if (!words.length) return
      const grouped: string[][] = []
      let lastTop: number | null = null
      for (const w of words) {
        const top = w.offsetTop
        if (lastTop === null || Math.abs(top - lastTop) > 2) grouped.push([])
        grouped[grouped.length - 1].push((w.textContent ?? '').trim())
        lastTop = top
      }
      setLines(grouped.map((g) => g.join(' ')))
    }
    // Always measure before the first paint, so redacted text never shows a frame without its
    // bars. (Waiting on the font status cost one copy-free frame when several copies of a page
    // mount at once, e.g. the turning page's slices on arrival at the foil screen: a flicker.)
    // If fonts are still loading, measure again once they're in, in case the line breaks move.
    measure()
    // Measured in a fallback font, the breaks can be wrong (a narrower fallback fits two lines on
    // one, which then overflows its box once the real font is in). So when the fonts arrive, lay
    // the words out again and re-measure.
    if (!fontsIn && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(() => {
        if (cancelled) return
        setLines(null)
        setFontsIn(true)
      })
    }
    return () => {
      cancelled = true
    }
  }, [text, reduceMotion, done, fontsIn])

  const content = (() => {
    // Covering it back up: bars are drawn back on over the measured lines.
    if (hide && lines && !reduceMotion) {
      return lines.map((line, i) => (
        <span key={`cover-${i}`} className="block">
          <span className="relative inline-block whitespace-nowrap">
            {line}
            <span data-baseline aria-hidden className="inline-block h-0 w-0 align-baseline" />
            <MarkerBar
              seed={hash(text) + i * 101}
              play
              mode="cover"
              delay={i * stagger}
              direction={direction}
              onDone={i === lines.length - 1 ? onHidden : undefined}
            />
          </span>
        </span>
      ))
    }

    if (reduceMotion) return text

    // Finished: the same line layout the bars sat on, just without them, so nothing moves when
    // the last bar lifts. (Swapping back to plain text re-laid the lines out, which could shift
    // the copy.) If the width changes later, plain text, so it can re-wrap.
    if (done) {
      if (resized || !lines) return text
      return lines.map((line, i) => (
        <span key={i} className="block">
          <span className="relative inline-block whitespace-nowrap">
            {line}
            <span data-baseline aria-hidden className="inline-block h-0 w-0 align-baseline" />
          </span>
        </span>
      ))
    }

    // First pass: invisible words, only used to measure line breaks.
    if (!lines) {
      return (
        <span className="opacity-0">
          {text.split(' ').map((word, i) => (
            <span key={i} data-word>
              {i > 0 ? ' ' : ''}
              {word}
            </span>
          ))}
        </span>
      )
    }

    return lines.map((line, i) => (
      <span key={i} className="block">
        <span className="relative inline-block whitespace-nowrap">
          {line}
          {/* Zero-size probe sitting on the baseline, used to place the bar on the letters. */}
          <span data-baseline aria-hidden className="inline-block h-0 w-0 align-baseline" />
          <MarkerBar
            seed={hash(text) + i * 101}
            play={(inView || ignoreView) && start && !HOLD}
            delay={delay + i * stagger}
            direction={direction}
            onDone={i === lines.length - 1 ? () => setDone(true) : undefined}
          />
        </span>
      </span>
    ))
  })()

  return createElement(as, { ref, className }, content)
}

/**
 * The same marker reveal for artwork that isn't live text, such as the HONEYPOT logo.
 * One bar covers the whole piece, in its colour (`currentColor`), and wipes right → left.
 */
export function RedactMark({
  children,
  className = '',
  delay = 0,
  seed = 1,
}: {
  children: ReactNode
  className?: string
  delay?: number
  seed?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.3 })
  const reduceMotion = useReducedMotion()
  const [done, setDone] = useState(false)

  return (
    <div ref={ref} className={`relative ${className}`}>
      {children}
      {!reduceMotion && !done && (
        <MarkerBar seed={seed} play={inView && !HOLD} delay={delay} onDone={() => setDone(true)} />
      )}
    </div>
  )
}

function MarkerBar({
  seed,
  play,
  delay,
  onDone,
  direction = 'rtl',
  mode = 'reveal',
}: {
  seed: number
  play: boolean
  delay: number
  onDone?: () => void
  direction?: Direction
  /** 'reveal': starts covering the text and wipes away. 'cover': starts away and draws on. */
  mode?: 'reveal' | 'cover'
}) {
  const ref = useRef<HTMLSpanElement>(null)
  // The window slides toward where the reveal ends; the stroke counter-slides to stay put.
  const slide = direction === 'rtl' ? -100 : 100
  const [fit, setFit] = useState<{ top: number; height: number } | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)

  // Fit the bar to the letters themselves (tallest letter to lowest descender), not the
  // line box, so stacked lines keep a small gap between their bars.
  useLayoutEffect(() => {
    const line = ref.current?.parentElement
    if (!line) return
    const jitter = (mulberry32(seed + 7)() - 0.5) * 1.2 // up to ±0.6px off-centre
    const probe = line.querySelector<HTMLElement>('[data-baseline]')
    if (!probe) {
      // Artwork (e.g. the logo): fit to its box.
      setFit({ top: -INK_PAD + jitter, height: line.offsetHeight + INK_PAD * 2 })
      return
    }
    const cs = getComputedStyle(line)
    let str = line.textContent ?? ''
    if (cs.textTransform === 'uppercase') str = str.toUpperCase()
    const ctx = measureCtx()
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    const m = ctx.measureText(str)
    const baseline = probe.offsetTop
    setFit({
      top: baseline - m.actualBoundingBoxAscent - INK_PAD + jitter,
      height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + INK_PAD * 2,
    })
  }, [seed])

  // Then measure the bar so its edge texture is drawn in real pixels: roughness stays the
  // same on a short label and a long paragraph line, instead of being stretched.
  useLayoutEffect(() => {
    const el = ref.current
    if (el && fit) setSize({ w: el.offsetWidth, h: el.offsetHeight })
  }, [fit])

  const bar = useMemo(() => (size ? makeBar(seed, size.w, size.h) : null), [seed, size])

  return (
    <motion.span
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute z-10 block"
      style={{
        // Hugs the letters with a hair of padding, nudged off-centre like a rushed stroke.
        top: fit ? fit.top : '-0.1em',
        height: fit ? fit.height : '1.3em',
        left: `${-0.22 - (bar?.overshootL ?? 0)}em`,
        right: `${-0.22 - (bar?.overshootR ?? 0)}em`,
        rotate: bar?.angle ?? 0,
      }}
    >
      {/* Mask window. It slides one way while the stroke inside slides back by the same amount,
          so the mark stays put and is wiped away from one end: a mask, not a squash.
          Both are plain translations, so phones composite them without repainting.
          The window is a little taller than the bar so ink bleeding past the edges isn't cut. */}
      <motion.span
        className="absolute inset-x-0 -top-1 -bottom-1 block overflow-hidden"
        initial={{ x: mode === 'cover' ? `${slide}%` : '0%' }}
        animate={{ x: play === (mode === 'reveal') ? `${slide}%` : '0%' }}
        transition={wipe(delay)}
        onAnimationComplete={play ? onDone : undefined}
      >
        <motion.span
          className="absolute inset-x-0 top-1 bottom-1 block"
          initial={{ x: mode === 'cover' ? `${-slide}%` : '0%' }}
          animate={{ x: play === (mode === 'reveal') ? `${-slide}%` : '0%' }}
          transition={wipe(delay)}
        >
          {bar && size ? (
            // Ink is currentColor, so the bar always matches the text it covers.
            <svg
              viewBox={`0 0 ${size.w} ${size.h}`}
              preserveAspectRatio="none"
              className="block size-full overflow-visible"
            >
              <path d={bar.body} fill="currentColor" />
              {/* Ink bleeding into the paper along the edges. */}
              <path d={bar.bleed} fill="currentColor" />
              {/* Heavier ink where the nib first pressed down, fading out along the stroke. */}
              <defs>
                <radialGradient id={`pool-${seed}`}>
                  <stop offset="0" stopColor="black" stopOpacity={0.16} />
                  <stop offset="1" stopColor="black" stopOpacity={0} />
                </radialGradient>
              </defs>
              <ellipse {...bar.pool} fill={`url(#pool-${seed})`} />
              {/* Streaks from the felt tip: darker drags and a wet sheen. */}
              {bar.streaks.map((s, i) => (
                <path
                  key={i}
                  d={s.d}
                  fill="none"
                  stroke={s.dark ? 'black' : 'white'}
                  strokeOpacity={s.dark ? 0.16 : 0.1}
                  strokeWidth={s.width}
                  strokeLinecap="round"
                />
              ))}
            </svg>
          ) : null}
        </motion.span>
      </motion.span>
    </motion.span>
  )
}

const wipe = (delay: number) =>
  ({ duration: LINE_DURATION, ease: [0.6, 0, 0.9, 0.4], delay }) as const

type Pt = [number, number]

/**
 * Builds one hand-drawn wet-marker bar at the given pixel size. Deterministic per seed,
 * so a line always gets the same stroke. Everything here is static geometry computed once:
 * no SVG filters, so phones only ever composite a transform.
 */
function makeBar(seed: number, w: number, h: number) {
  const rnd = mulberry32(seed)
  const r = (min: number, max: number) => min + rnd() * (max - min)

  // Chisel tip: both ends are near-straight and lean the same way, like the flat felt
  // of a marker dragged across the line. `slant` is how far the end leans.
  const slant = h * r(0.04, 0.12) * (rnd() > 0.5 ? 1 : -1)
  const corner = Math.min(2, h * 0.08)
  const topY = h * 0.03
  const botY = h * 0.97
  const lean = Math.abs(slant)
  const xTL = (slant > 0 ? 0 : lean) + corner
  const xBL = (slant > 0 ? lean : 0) + corner
  const xTR = w - (slant > 0 ? lean : 0) - corner
  const xBR = w - (slant > 0 ? 0 : lean) - corner

  // Edge = gentle wobble (unsteady hand) + a little fine grit (felt on paper).
  const edge = (y0: number, x0: number, x1: number, dir: 1 | -1): Pt[] => {
    const pts: Pt[] = []
    const n = Math.max(6, Math.round((x1 - x0) / 7))
    const phase = r(0, Math.PI * 2)
    const freq = r(0.8, 1.6)
    const amp = h * 0.02
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const wobble = Math.sin(phase + t * Math.PI * freq) * amp
      const grit = r(-0.35, 0.35)
      pts.push([x0 + t * (x1 - x0), y0 + (wobble + grit) * dir])
    }
    return dir === 1 ? pts : pts.reverse()
  }

  // Square end from one corner to the other, with only a hint of unevenness.
  const end = (from: Pt, to: Pt): Pt[] =>
    [0.25, 0.5, 0.75].map((t) => [
      from[0] + (to[0] - from[0]) * t + r(-0.3, 0.3),
      from[1] + (to[1] - from[1]) * t,
    ])

  const top = edge(topY, xTL, xTR, 1)
  const bottom = edge(botY, xBL, xBR, -1)
  // Corners are only just softened (cut by `corner` px), so the ends read as square.
  const rTop: Pt = [xTR + corner, topY + corner]
  const rBot: Pt = [xBR + corner, botY - corner]
  const lBot: Pt = [xBL - corner, botY - corner]
  const lTop: Pt = [xTL - corner, topY + corner]
  const pts = [
    ...top,
    rTop,
    ...end(rTop, rBot),
    rBot,
    ...bottom,
    lBot,
    ...end(lBot, lTop),
    lTop,
  ]
  const body = 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z'

  // Small blobs half outside the edge: ink feathering into the paper.
  let bleed = ''
  const blobs = Math.round(w / 45)
  for (let i = 0; i < blobs; i++) {
    const onTop = rnd() > 0.5
    const src = onTop ? top : bottom
    const [x, y] = src[Math.floor(rnd() * src.length)]
    const rad = r(0.5, 1.1)
    const cy = y + (onTop ? -1 : 1) * rad * r(0.2, 0.7)
    bleed += `M${(x - rad).toFixed(1)} ${cy.toFixed(1)}a${rad.toFixed(1)} ${rad.toFixed(1)} 0 1 0 ${(rad * 2).toFixed(1)} 0a${rad.toFixed(1)} ${rad.toFixed(1)} 0 1 0 ${(-rad * 2).toFixed(1)} 0`
  }

  // Streaks run the length of the stroke, wavering slightly.
  const streaks = Array.from({ length: 4 }, (_, i) => {
    const y = h * r(0.22, 0.78)
    const x1 = r(h * 0.5, w * 0.3)
    const x2 = r(w * 0.6, w - h * 0.5)
    const d = `M${x1.toFixed(1)} ${y.toFixed(1)} Q${((x1 + x2) / 2).toFixed(1)} ${(y + r(-1.5, 1.5)).toFixed(1)} ${x2.toFixed(1)} ${(y + r(-1, 1)).toFixed(1)}`
    return { d, dark: i % 2 === 0, width: r(0.6, 1.4) }
  })

  // The tilt must never expose text at the ends of a long line: limit it so each end
  // moves at most ~1px. Short lines get the full, hastier angle.
  const maxAngle = Math.min(MAX_ANGLE, (Math.atan(1 / (w / 2)) * 180) / Math.PI)

  return {
    body,
    bleed,
    streaks,
    pool: { cx: h * r(0.7, 1.1), cy: h / 2, rx: h * r(1.2, 1.8), ry: h * 0.45 },
    angle: r(0.45, 1) * maxAngle * (rnd() > 0.5 ? 1 : -1),
    overshootL: r(0, 0.18),
    overshootR: r(0, 0.18),
  }
}

function mulberry32(a: number) {
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
