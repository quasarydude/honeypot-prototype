import { motion, useTransform, type MotionValue } from 'motion/react'

/**
 * A dog-eared bottom-right corner: the page corner folded up towards the reader, showing the
 * plain back of the paper, with the page beneath peeking out under it and a soft shadow cast by
 * the fold. It sits on the page itself (so it turns with the page), and `size` (px along each
 * edge from the corner, 0 = flat) is animated by the booklet to lift and settle as a nudge to
 * swipe.
 */

const BOX = 120 // px: the corner area the curl can occupy (page px)
const PAPER = '#fcf4f0' // the page's paper colour
const RADIUS = 18 // the page's rounded outer corner (Pages.tsx)

export function PageCurl({ size }: { size: MotionValue<number> }) {
  // Corner C (BOX, BOX); the fold runs from A (on the bottom edge) to B (on the right edge).
  // The flap is the corner reflected across the fold, so its tip lands at (BOX - s, BOX - s).
  const under = useTransform(size, (s) => (s < 0.5 ? '' : `M${BOX - s},${BOX} L${BOX},${BOX} L${BOX},${BOX - s} Z`))
  const flap = useTransform(size, (s) => {
    if (s < 0.5) return ''
    const ax = BOX - s
    const ay = BOX
    const bx = BOX
    const by = BOX - s
    const tx = BOX - s
    const ty = BOX - s
    // The tip is rounded like the page corner it came from (scaled down for small folds).
    const r = Math.min(RADIUS * 0.8, s * 0.3)
    // The flap's free edges bow out slightly: paper curls, it doesn't fold flat.
    const bow = s * 0.1
    return [
      `M${ax},${ay}`,
      `Q${ax - bow},${(ay + ty) / 2} ${tx},${ty + r}`, // up the left edge, curling outward
      `Q${tx},${ty} ${tx + r},${ty}`, // round the tip
      `Q${(bx + tx) / 2},${by - bow} ${bx},${by}`, // along the top edge back to the right side
      'Z',
    ].join(' ')
  })
  const visible = useTransform(size, (s) => (s < 0.5 ? 'hidden' : 'visible'))

  return (
    <motion.svg
      aria-hidden
      className="pointer-events-none absolute right-0 bottom-0 overflow-visible"
      width={BOX}
      height={BOX}
      viewBox={`0 0 ${BOX} ${BOX}`}
      style={{ visibility: visible }}
    >
      <defs>
        {/* The page beneath, in the fold's shadow near the crease. */}
        <linearGradient id="curl-under" x1="0.5" y1="0.5" x2="1" y2="1">
          <stop offset="0" stopColor="#c9bfb7" />
          <stop offset="0.45" stopColor="#e9e0d8" />
          <stop offset="1" stopColor={PAPER} />
        </linearGradient>
        {/* The back of the paper: lit along the crease, turning away from the light at the tip. */}
        <linearGradient id="curl-flap" x1="1" y1="1" x2="0.15" y2="0.15">
          <stop offset="0" stopColor="#fffaf6" />
          <stop offset="0.55" stopColor="#f2e9e1" />
          <stop offset="1" stopColor="#d9cec4" />
        </linearGradient>
        <filter id="curl-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>
      {/* Where the corner lifted off: the page underneath. */}
      <motion.path d={under} fill="url(#curl-under)" />
      {/* The fold's shadow on the page, thrown up and to the left. */}
      <motion.path d={flap} fill="rgba(40, 20, 15, 0.28)" filter="url(#curl-shadow)" transform="translate(-3 -3)" />
      {/* The folded-back corner. */}
      <motion.path d={flap} fill="url(#curl-flap)" stroke="rgba(120, 95, 80, 0.18)" strokeWidth={0.6} />
    </motion.svg>
  )
}
