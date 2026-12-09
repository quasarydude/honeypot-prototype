import { animate, motion, useMotionTemplate, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import type { ReactNode } from 'react'
import { PAGE_H, PAGE_W, SCENE } from './settings.ts'

/**
 * One leaf of the booklet (a sheet with a front and a back), hinged at the spine.
 *
 * The "flimsy card stock" bend: the leaf is STRIPS strips hinged to each other, and each strip
 * runs on its own timing curve. Strips near the free edge turn early, strips near the spine
 * turn late, so a lifted page stays nearly flat at the spine and curls up towards its edge,
 * like paper peeled up by a finger at the edge. It then slaps down with a small wobble
 * (`flop`) instead of swinging like a board.
 * Everything is plain 3D transforms, so phones composite it without repainting.
 */

const STRIPS = SCENE.strips // 5 by default (10 was tried: not worth the extra layers)
/**
 * Which way the sheet curls mid-turn.
 *  1: the free edge leads, as if lifted by a finger at the edge (curls up from the edge).
 * -1: the free edge trails behind the spine (the sheet bows the other way).
 */
const CURL = 1
/** How strongly `bend` spreads the strips' timing. Higher = more curve. */
const CURVE = 1 / 22
/** Darkest a strip gets when standing on edge to the light (0–1). */
const SHADE = 0.22
/** Darkest the shadow a turning page casts on the page beneath (0–1). */
const CAST = 0.8
/** Share of the cast shadow tucked under the sheet (solid), before it spills past the edge (0–1). */
const TUCK = 0.3
/**
 * How far over the first page is when it hides all of the open cover that's on screen (0–1). Tuned:
 * its edge is past the left of the screen (from ~0.6), and it still bulges over the spine (until
 * ~0.7), after which the cover's top corner would peek out there.
 */
const COVERED = 0.62

// Solid under the sheet, then darkest at its edge and fading out beyond it.
const spillAt = (t: number) => `${(TUCK + (1 - TUCK) * t) * 100}%`
const CAST_GRADIENT = `linear-gradient(to right, rgba(0,0,0,0.7) ${spillAt(0)}, rgba(0,0,0,0.32) ${spillAt(0.3)}, rgba(0,0,0,0.1) ${spillAt(0.65)}, rgba(0,0,0,0) 100%)`

/** A leaf's motion: how far it has turned (0 right → 1 left) and its landing wobble. */
export type LeafState = { progress: MotionValue<number>; flop: MotionValue<number> }

/** Turn a leaf over (or back), then let it land and slap flat: the outer edge overshoots, then settles. */
export async function turnLeaf(leaf: LeafState, to: 0 | 1, duration: number, bend: number) {
  await animate(leaf.progress, to, { duration, ease: [0.45, 0.05, 0.3, 1] })
  // It only ever lifts the edge: it never bends below flat, into the pages it landed on.
  animate(leaf.flop, [0, -bend * 0.55, -bend * 0.06, -bend * 0.2, 0], { duration: 0.46, ease: 'easeOut' })
}

type Props = {
  front: ReactNode
  back: ReactNode
  /** 0 = lying on the right-hand stack, 1 = turned over onto the left. */
  progress: MotionValue<number>
  /** Extra bend in degrees, used for the landing wobble. */
  flop: MotionValue<number>
  /** How far the outer strips trail mid-turn, in degrees per hinge. Higher = floppier. */
  bend: number
  /** Height above the table while on the right stack, and once turned onto the left. */
  zRight: number
  zLeft: number
  /** Progress of the leaf above this one (undefined for the top leaf, i.e. the cover). */
  above?: MotionValue<number>
  /** The leaf below this one (undefined for the last leaf). */
  below?: { progress: MotionValue<number>; flop: MotionValue<number> }
  /** Px the leaf reaches past the pages at its outer edge, top and bottom (covers: OVERHANG). */
  overhang?: number
}

/** A leaf's size: its strips' width and its height. */
type Size = { stripW: number; h: number }

export function Leaf({ front, back, progress, flop, bend, zRight, zLeft, above, below, overhang = 0 }: Props) {
  const size: Size = { stripW: (PAGE_W + overhang) / STRIPS, h: PAGE_H + overhang * 2 }
  // Only draw a leaf while it can be seen: from the moment the leaf above it starts to lift
  // (uncovering it) until the leaf below it has landed on top of it on the left and stopped
  // wobbling (its lifted edge would otherwise show the table through the gap). Stacked
  // leaves sit fractions of a pixel apart, so drawing hidden ones makes them z-fight —
  // the content underneath flickers through while the camera moves.
  // A cover is bigger than the pages, so its edge would still show past a landed page: it goes
  // sooner, as soon as the page turning onto it is over everything in view.
  const started = useMotionValue(1)
  const neverLands = useMotionValue(0)
  const visibility = useTransform(
    [above ?? started, below?.progress ?? neverLands, below?.flop ?? neverLands],
    ([a, b, bFlop]: number[]) => {
      const covered = overhang > 0 ? b >= COVERED : b >= 1 && Math.abs(bFlop) <= 0.05
      return a > 0 && !covered ? 'visible' : 'hidden'
    },
  )

  // Each strip's turn (0–1) follows p^exponent. Exponent > 1 turns late, < 1 turns early.
  // The spread between spine and edge comes from `bend`: card stock barely curves, thin
  // pages curve a lot. At p = 0 and p = 1 every strip is flat, so the page lands flat.
  const spread = Math.min(0.95, bend * CURVE)
  const exponents = Array.from({ length: STRIPS }, (_, k) => {
    const t = k / (STRIPS - 1) // 0 at the spine, 1 at the edge
    const towardsEdge = CURL === 1 ? t : 1 - t
    return 1 + spread - towardsEdge * spread * 1.55 // e.g. 1.9 at the spine → 0.46 at the edge
  })
  // Absolute angle of each strip (degrees, 0 = flat on the right, -180 = flat on the left).
  // The landing wobble adds a little extra curl towards the edge, always lifting it off the
  // stack it landed on (so it never dips into the pages below when landing back on the right).
  const abs = exponents.map((e, k) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed count, same order every render
    useTransform([progress, flop], ([p, f]: number[]) => {
      const turn = -180 * Math.pow(Math.min(1, Math.max(0, p)), e)
      const landedLeft = p > 0.5 ? 1 : -1
      return turn + (-CURL * landedLeft * f * k) / (STRIPS - 1)
    }),
  )
  // Each hinge's angle relative to the strip before it (what the nested transforms need).
  const angles = abs.map((a, k) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed count, same order every render
    useTransform(k === 0 ? [a] : [a, abs[k - 1]], ([cur, prev = 0]: number[]) => cur - prev),
  )

  // Lighting: the light is over the camera, so a strip is brightest lying flat and darkest
  // standing on edge. Shade is worked out per hinge line and each strip blends between its
  // two edges, so the page shades smoothly with no bands at the seams.
  const shadeAt = (deg: number) => (1 - Math.abs(Math.cos((deg * Math.PI) / 180))) * SHADE
  const hingeShade = Array.from({ length: STRIPS + 1 }, (_, h) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks -- fixed count, same order every render
    useTransform(
      [abs[Math.max(0, h - 1)], abs[Math.min(STRIPS - 1, h)]],
      ([a, b]: number[]) => (shadeAt(a) + shadeAt(b)) / 2,
    ),
  )

  // Cast shadow on the page underneath. Seen from above, the lifted sheet hides whatever is
  // directly beneath it, so the visible shadow is the part that spills past its edge onto the
  // uncovered page: darkest at the edge, fading out beyond it, reaching further the higher
  // the sheet is lifted. It lies flat on the page below and only moves, scales and fades.
  const footprint = useTransform(abs, (as: number[]) =>
    as.reduce((x, a) => x + size.stripW * Math.cos((a * Math.PI) / 180), 0),
  )
  const liftAmount = useTransform(progress, (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p))))
  // The spill runs from a thin contact line to ~55% of the page. The shadow also starts some way
  // in under the sheet: perspective draws the raised edge nearer the spine than the point
  // straight below it, so a shadow starting at that point leaves a bright sliver of page between
  // the two. It never starts beyond the spine, where it would show on the facing page.
  const castStart = useTransform([footprint, liftAmount], ([x, l]: number[]) => {
    const tuck = (PAGE_W * (0.05 + 0.5 * l) * TUCK) / (1 - TUCK)
    return Math.sign(x || 1) * Math.max(0, Math.abs(x) - tuck)
  })
  const castScale = useTransform([footprint, liftAmount, castStart], ([x, l, start]: number[]) => {
    const side = Math.sign(x || 1)
    return (x + side * PAGE_W * (0.05 + 0.5 * l) - start) / PAGE_W
  })
  // Fades out as the sheet passes upright (an upright page casts almost nothing on either
  // side), so the shadow never jumps from one page to the other at full strength.
  const castOpacity = useTransform([liftAmount, footprint], ([l, x]: number[]) => {
    const overPage = Math.min(1, Math.abs(x) / (PAGE_W * 0.3))
    return Math.min(1, l * 3) * overPage * overPage * CAST
  })
  // Lie just above the page beneath: on the right while the sheet is over the right page,
  // on the left once it's over the left.
  const castZ = useTransform(footprint, (x) => (x >= 0 ? zRight : zLeft) - 0.4)

  // Lift slightly mid-turn so a turning leaf never clips through the stack.
  const z = useTransform(progress, (p) => zRight + (zLeft - zRight) * p + Math.sin(Math.PI * p) * 3)

  return (
    <>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: 0,
          top: -PAGE_H / 2,
          width: PAGE_W,
          height: PAGE_H,
          originX: 0,
          x: castStart,
          scaleX: castScale,
          z: castZ,
          opacity: castOpacity,
          visibility,
          background: CAST_GRADIENT,
        }}
      />
      <motion.div
        className="absolute"
        style={{
          left: 0,
          top: -size.h / 2,
          width: size.stripW,
          height: size.h,
          transformStyle: 'preserve-3d',
          transformOrigin: '0% 50%',
          z,
          rotateY: angles[0],
          visibility,
        }}
      >
        <Strip index={0} size={size} front={front} back={back} angles={angles} shades={hingeShade} />
      </motion.div>
    </>
  )
}

function Strip({
  index,
  size,
  front,
  back,
  angles,
  shades,
}: {
  index: number
  size: Size
  front: ReactNode
  back: ReactNode
  angles: MotionValue<number>[]
  shades: MotionValue<number>[]
}) {
  return (
    <>
      <Face side="front" index={index} size={size} shades={shades}>
        {front}
      </Face>
      <Face side="back" index={index} size={size} shades={shades}>
        {back}
      </Face>
      {index < STRIPS - 1 && (
        <motion.div
          className="absolute top-0"
          style={{
            left: size.stripW,
            width: size.stripW,
            height: size.h,
            transformStyle: 'preserve-3d',
            transformOrigin: '0% 50%',
            rotateY: angles[index + 1],
          }}
        >
          <Strip index={index + 1} size={size} front={front} back={back} angles={angles} shades={shades} />
        </motion.div>
      )}
    </>
  )
}

/** One strip's slice of a page face. Each strip shows its own fifth of the full page. */
function Face({
  side,
  index,
  size,
  shades,
  children,
}: {
  side: 'front' | 'back'
  index: number
  size: Size
  shades: MotionValue<number>[]
  children: ReactNode
}) {
  // The back is seen mirrored, so strip 0 (at the spine) shows the back page's right fifth.
  const offset = side === 'front' ? index : STRIPS - 1 - index
  // Shade blends from this strip's spine-side hinge to its edge-side hinge. The back face is
  // mirrored, so its gradient runs the other way.
  const [near, far] = [shades[index], shades[index + 1]]
  const shading =
    side === 'front'
      ? useMotionTemplate`linear-gradient(to right, rgba(0,0,0,${near}), rgba(0,0,0,${far}))`
      : useMotionTemplate`linear-gradient(to right, rgba(0,0,0,${far}), rgba(0,0,0,${near}))`
  return (
    <div
      className="absolute top-0 overflow-hidden"
      style={{
        left: 0,
        // +0.6px overlap hides hairline seams between strips.
        width: size.stripW + 0.6,
        height: size.h,
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: side === 'back' ? 'rotateY(180deg)' : undefined,
      }}
    >
      <div className="absolute top-0" style={{ left: -offset * size.stripW, width: size.stripW * STRIPS, height: size.h }}>
        {children}
      </div>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: shading }} />
    </div>
  )
}
