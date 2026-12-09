import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useState } from 'react'
import { COVER_H, COVER_W } from './settings.ts'

/**
 * Venetian-blind shadows over the closed handbook: a moody reveal of the cover.
 *
 * The book lands under the striped shadow of a blind, falling over the top three quarters of the
 * screen. Then the blind is raised: the whole striped
 * shadow rolls off from the bottom right to the top left, its last slat leading full light across
 * the book, until the cover sits in the clear just before it opens. Nothing fades: the shadow
 * simply moves off.
 *
 * Two layers, so the book reads as a raised object:
 *  - the desk's shadow, a plane under the book in the 3D stage (the book hides it);
 *  - the cover's own, drawn on the cover (so it rides the book's 3D). It's offset from the desk's
 *    (a jog at the book's edge, as a shadow stepping up onto something does) and rolls a little
 *    faster, so the two drift apart as it goes.
 *
 * Distances are stage px (the cover's own px); the slats run at 30°, and the shadow rolls square
 * to them, up and to the left.
 */
export const BLINDS = {
  delay: 0.35, // s after the book lands before the blind starts to rise
  duration: 2.1, // s: the shadow rolling off
  coverLag: 0.3, // s: the cover's shadow starts moving this long after the desk's
}
const K = COVER_W / 275 // the closed book is drawn 275px wide on screen: screen px → stage px
const SLAT = { shade: 44 * K, soft: 12 * K, light: 30 * K } // wide slats, few of them
const TURN = -30 // deg: the slats
const DESK_SHADE = 'rgba(4, 2, 2, 0.6)'
const COVER_SHADE = 'rgba(30, 6, 8, 0.5)'

// Where the shadow's trailing edge (its last slat) is, across the slats, from the screen's centre.
// It starts about three quarters of the way down the screen (the bottom-right corner is already in
// light) and ends past the top-left corner.
const ROLL = { from: 360, to: -900 }
// The cover's shadow, relative to the desk's: bigger slats (it's nearer the blind, so its shadow
// is cast larger), a step at the book's edge, and a little faster, so the two never line up.
const COVER = { lead: -40, speed: 1.15, slats: 1.35 }

const period = (k = 1) => (SLAT.shade + SLAT.soft * 2 + SLAT.light) * k

/** Stripes from the top down, ending on a slat's soft trailing edge (the shadow's last line). */
function bands(colour: string, k = 1) {
  const [shade, soft, light] = [SLAT.shade * k, SLAT.soft * k, SLAT.light * k]
  const PERIOD = period(k)
  return `repeating-linear-gradient(to bottom, transparent 0, transparent ${light}px, ${colour} ${light + soft}px, ${colour} ${light + soft + shade}px, transparent ${PERIOD}px)`
}

/**
 * Drives the reveal: 0 = in shade, 1 = full light. `p` is the desk's shadow, `cover` the book's
 * (the same roll, BLINDS.coverLag later). `done` once both are gone.
 */
export function useBlinds(play: boolean) {
  const p = useMotionValue(0)
  const cover = useMotionValue(0)
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!play) return
    // Smooth (cubic in-out): a slow, soft start, a long glide through the middle, a soft stop.
    const roll = { duration: BLINDS.duration, ease: [0.65, 0, 0.35, 1] as const }
    const runs = [
      animate(p, 1, { ...roll, delay: BLINDS.delay }),
      animate(cover, 1, { ...roll, delay: BLINDS.delay + BLINDS.coverLag }),
    ]
    Promise.all(runs).then(() => setDone(true))
    return () => runs.forEach((r) => r.stop())
  }, [play, p, cover])
  return { p, cover, done }
}

// The shadow's size (stage px): long enough across the slats to cover the screen until its edge
// arrives, and wide enough along them to span it.
const PATCH = { w: 1700, h: 1500 }

/**
 * The striped shadow, its trailing edge at `edge` across the slats from the layer's centre.
 *
 * Its edges soften progressively to the right, as a real blind's shadow does further from the
 * window: a sharp copy and a blurred copy, crossfaded across the layer (`fade`: % of the layer's
 * width where the blur starts taking over, and where it's all blur).
 */
function Shadow({
  edge,
  colour,
  slats = 1,
  blur,
  fade,
}: {
  edge: MotionValue<number>
  colour: string
  slats?: number
  blur: number
  fade: [number, number]
}) {
  // A whole number of stripes, so the shadow ends on its last slat's soft edge, not mid-band.
  const height = Math.ceil(PATCH.h / period(slats)) * period(slats)
  const y = useTransform(edge, (e) => e - height)
  const stripes = (filter?: string) => (
    <div className="absolute top-1/2 left-1/2 size-0" style={{ rotate: `${TURN}deg` }}>
      <motion.div
        className="absolute"
        style={{ left: -PATCH.w / 2, top: 0, width: PATCH.w, height, y, filter, backgroundImage: bands(colour, slats) }}
      />
    </div>
  )
  const sharp = `linear-gradient(to right, black ${fade[0]}%, transparent ${fade[1]}%)`
  const soft = `linear-gradient(to right, transparent ${fade[0]}%, black ${fade[1]}%)`
  return (
    <>
      <div className="absolute inset-0" style={{ maskImage: sharp, WebkitMaskImage: sharp }}>
        {stripes()}
      </div>
      <div className="absolute inset-0" style={{ maskImage: soft, WebkitMaskImage: soft }}>
        {stripes(`blur(${blur}px)`)}
      </div>
    </>
  )
}

/**
 * The desk's shadow: a plane on the desk, inside the 3D stage and under the book, so the book
 * hides it (the cover carries its own, CoverBlinds).
 */
const DESK_SIZE = 3200
export function DeskBlinds({ p, done }: { p: MotionValue<number>; cover: MotionValue<number>; done: boolean }) {
  const edge = useTransform(p, [0, 1], [ROLL.from, ROLL.to])
  if (done) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute overflow-hidden"
      style={{ left: -DESK_SIZE / 2, top: -DESK_SIZE / 2, width: DESK_SIZE, height: DESK_SIZE, transform: 'translateZ(-1px)' }}
    >
      {/* The screen spans about 41–59% of the plane's width. */}
      <Shadow edge={edge} colour={DESK_SHADE} blur={40} fade={[42, 58]} />
    </div>
  )
}

/** The cover's own shadow: a layer just over the closed cover, inside the book's 3D. */
const COVER_RADIUS = 34 // the cover's corners (Pages.tsx)
export function CoverBlinds({ cover, done }: { p: MotionValue<number>; cover: MotionValue<number>; done: boolean }) {
  const edge = useTransform(cover, [0, 1], [ROLL.from * COVER.speed + COVER.lead, ROLL.to * COVER.speed + COVER.lead])
  if (done) return null
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-0 left-0 overflow-hidden"
      style={{ width: COVER_W, height: COVER_H, borderRadius: `0 ${COVER_RADIUS}px ${COVER_RADIUS}px 0` }}
    >
      {/* Nearer the blind, so a little crisper than the desk's. */}
      <Shadow edge={edge} colour={COVER_SHADE} slats={COVER.slats} blur={26} fade={[15, 95]} />
    </div>
  )
}
