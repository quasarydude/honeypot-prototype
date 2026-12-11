import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useMotionValueEvent,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import packImg from '../../assets/foil/pack.webp'
import crinkleImg from '../../assets/foil/crinkle.webp'
import swipeToTear from '../../assets/foil/swipe-to-tear.svg'
import swipeToTearBlack from '../../assets/foil/swipe-to-tear-black.svg'
import { useContrast } from '../contrast.tsx'
import { CARD_H, CARD_SHAPE, CARD_W, TacticCard } from './TacticCard.tsx'
import {
  add,
  area,
  centroid,
  dist,
  exitPoint,
  inside,
  len,
  mul,
  norm,
  perp,
  splitRect,
  sub,
  toClipPath,
  turnTowards,
  type Pt,
  type Rect,
} from './geometry.ts'

/**
 * Foil pack (Figma "Agency Player 1/2", 869:83376 / 1135:10042).
 *
 * - Drops onto the page from above and settles with a small foil flex.
 * - Lighting: the render is the base; a bright sheen band is masked by a crinkle map made from
 *   the render. While the pack waits, the band sweeps across it every few seconds (an invitation
 *   to touch it); phone tilt also moves it. Thanks to the mask, the
 *   light catches the embossing, creases and crimps rather than flat areas.
 * - Tear: swipe down anywhere on the pack and a tear starts at the top edge above your finger,
 *   following it down (within 8° of vertical, with jagged teeth). The pack splits along it; the
 *   smaller strip is the flap, which peels down over a hinge at the tear's tip. Let go — or hold
 *   still — and the tear finishes itself to the bottom edge.
 * - The wrapper's two pieces then slide off opposite sides of the screen.
 * - Then the pack slides away and the card ("The Charmer") rises out to its full size, and
 *   flips on tap to the tips on its back. (Its text is printed, so it's never redacted.)
 */

// Pack box at its on-screen size (Figma: 1536 × 2752 render shown at 437 × 783; this is the
// crop around the pack body). R = the pack body inside it.
export const BOX_W = 291
export const BOX_H = 485
const R: Rect = { x0: 3.4, y0: 3.4, x1: BOX_W - 3.4, y1: BOX_H - 3.4 }
const PACK_AREA = (R.x1 - R.x0) * (R.y1 - R.y0)
const ROTATION = 3 // degrees, as in Figma

const TEAR = {
  startReach: 44, // px beyond the pack where a swipe still counts
  startAfter: 8, // px the finger must travel down before the tear starts
  edgeMargin: 14, // px: the tear never starts right on a corner
  step: 6, // px per tear segment
  maxTurn: 0.22, // radians the tear can turn per segment (foil doesn't rip in tight curves)
  maxDrift: (8 * Math.PI) / 180, // the tear stays within 8° of straight down
  jag: 1.5, // px of jagged teeth either side of the line
  idleMs: 450, // finger held still this long mid-tear → the tear finishes by itself
  autoSpeed: 700, // px/s for the automatic finish
}

/** Clamp a direction to within TEAR.maxDrift of straight down (null if it points upwards). */
function towardsDown(v: Pt): Pt | null {
  if (v.y <= 0.05) return null
  const a = Math.max(-TEAR.maxDrift, Math.min(TEAR.maxDrift, Math.atan2(v.x, v.y)))
  return { x: Math.sin(a), y: Math.cos(a) }
}

/** The inviting glint: a diagonal sweep across the pack, repeated while it waits to be opened. */
const GLINT = {
  firstAfter: 0.35, // s after the pack lands
  sweep: 1.0, // s to cross the pack
  every: 2.8, // s from the start of one sweep to the next
  from: { x: -300, y: -380 }, // px: off the pack's top-left…
  to: { x: 300, y: 380 }, // …to off its bottom-right
  park: { x: 300, y: 380 }, // where it waits between sweeps (off the pack, so invisible)
}

/**
 * The beckoning corner: the pack's top-right corner creased over towards the reader (px folded
 * along each edge), lifting a little further every few seconds while the pack waits.
 */
const CORNER = {
  after: 0.9, // s after the pack lands before it first creases
  rest: 14, // the small crease it settles at
  peek: 26, // how far it bends over each time it beckons
  every: 2.6, // s between beckons
}

/**
 * The torn strip's curl: it's cut into FLAP_SECTIONS across its length (at these fractions of
 * the way from the hinge to its free end), and each section folds FLAP_CURL × the main fold
 * angle further than the one before it.
 */
const FLAP_SECTIONS = 3
const FLAP_SECTIONS_AT = [0.34, 0.68]
const FLAP_CURL = 0.2

/** Keep the part of a polygon on one side of a line (through `at`, square to `dir`). */
function clipHalf(poly: Pt[], at: Pt, dir: Pt, side: 1 | -1): Pt[] {
  const f = (q: Pt) => side * ((q.x - at.x) * dir.x + (q.y - at.y) * dir.y)
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const fa = f(a)
    const fb = f(b)
    if (fa >= 0) out.push(a)
    if ((fa >= 0) !== (fb >= 0)) {
      const k = fa / (fa - fb)
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })
    }
  }
  return out
}

type TearState = {
  path: Pt[] // jagged points, first one on the edge
  tip: Pt // smooth tip (path's last point without jag)
  dir: Pt
  side: 0 | 1 | -1 // which side of the tear is the flap (locked once clear)
  exited: boolean
  theta: number // flap fold angle
  /** The flap's fold, kept from the last frame it had a hinge (it holds once the tear exits). */
  fold?: { tip: Pt; u: Pt; up: Pt; sign: 1 | -1 }
  flapRatio: number
  flapCentre?: Pt
  mainCentre?: Pt
}

export function FoilPack({
  onTorn,
  onTearStart,
  onLanded,
  onFlip,
  cardLocked = false,
  stowed = false,
  raised = false,
  away = false,
  onRaise,
  dropDelay = 0, // falls as soon as the screen appears (a pause here read as dead time)
}: {
  onTorn?: () => void
  /** The user has started tearing the wrapper open. */
  onTearStart?: () => void
  /** The pack has dropped onto the page and settled. */
  onLanded?: () => void
  /** The card was flipped (true = showing its back, the tips). */
  onFlip?: (toBack: boolean) => void
  /** Card can't be flipped yet. */
  cardLocked?: boolean
  /** "I'm ready": the card turns face up and tucks down to peek in at the bottom of the screen. */
  stowed?: boolean
  /** Tucked card brought back up over the Ask card (Figma "Expand Tactic_01", 159:598). */
  raised?: boolean
  /** Tucked away, then slid right out of the screen (while the Ask card waits on the rival). */
  away?: boolean
  /** The tucked card was tapped (once it has come to rest). */
  onRaise?: () => void
  dropDelay?: number
}) {
  const anchorRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const edgeRef = useRef<SVGSVGElement>(null)
  const edgeLightRef = useRef<SVGPolylineElement>(null)
  const edgeShadeRef = useRef<SVGPolylineElement>(null)
  const flapWrapRef = useRef<HTMLDivElement>(null)
  const flapRef = useRef<HTMLDivElement>(null)
  // The flap curls in FLAP_SECTIONS hinged sections (each folds a little further than the last).
  const sectionRefs = useRef<(HTMLDivElement | null)[]>([])
  const backRefs = useRef<(HTMLDivElement | null)[]>([])
  const kinkRefs = useRef<(HTMLDivElement | null)[]>([])
  const tear = useRef<TearState | null>(null)
  const dragging = useRef(false)
  const finishing = useRef(false)

  const [phase, setPhase] = useState<'dropping' | 'ready' | 'tearing' | 'torn'>('dropping')
  const [cardOut, setCardOut] = useState(false)
  const [flipped, setFlipped] = useState(false)
  // Where the card goes while showing its back: lifted to the centre of the screen.
  const [focus, setFocus] = useState<Pt | null>(null)
  const cardRef = useRef<HTMLButtonElement>(null)
  const flipCard = () => {
    const toBack = !flipped
    if (stowed) {
      // Raised over the Ask card: it's already the focus, so it just turns over where it is
      // (no lift to the centre, no blur).
      setFlipped(toBack)
      return
    }
    if (toBack && cardRef.current) {
      // From the card's resting spot to the screen's centre, in the pack's (3°-turned) frame.
      const c = cardRef.current.getBoundingClientRect()
      const screen = anchorRef.current!.closest('main')!.getBoundingClientRect()
      const dx = screen.left + screen.width / 2 - (c.left + c.width / 2)
      const dy = screen.top + screen.height / 2 - (c.top + c.height / 2)
      const a = (-ROTATION * Math.PI) / 180
      setFocus({
        x: dx * Math.cos(a) - dy * Math.sin(a),
        y: CARD_REST_Y + dx * Math.sin(a) + dy * Math.cos(a),
      })
    } else {
      setFocus(null)
    }
    setFlipped(toBack)
    onFlip?.(toBack)
  }

  // Put away with × while showing its back: it turns face up again on the way down.
  useEffect(() => {
    if (stowed && !raised) setFlipped(false)
  }, [stowed, raised])

  // ---- Stow ----
  // Figma "Player 1 (Ask)" (1299:2113): the card sits mostly below the screen, turned 2°, its
  // centre 145px below the bottom edge, its visible strip optically centred (pinned to the
  // bottom, so the same strip peeks in on any phone height).
  const [stow, setStow] = useState<Pt | null>(null)
  const [raise, setRaise] = useState<Pt | null>(null)
  const [gone, setGone] = useState<Pt | null>(null)
  useEffect(() => {
    if (!stowed || !anchorRef.current) return
    const a = anchorRef.current.getBoundingClientRect() // 0 × 0: the pack's centre
    const screen = anchorRef.current.closest('main')!.getBoundingClientRect()
    const dx = screen.left + screen.width / 2 + STOW.x - a.left
    const dy = screen.bottom + STOW.below - a.top
    const r = (-ROTATION * Math.PI) / 180 // into the pack's 3°-turned frame
    const toPack = (x: number, y: number) => ({ x: x * Math.cos(r) - y * Math.sin(r), y: x * Math.sin(r) + y * Math.cos(r) })
    setStow(toPack(dx, dy))
    setGone(toPack(dx, dy + STOW.out))
    // Raised (159:598): same turn, centre 17px right of and 40px below the screen's centre.
    setRaise(toPack(screen.left + screen.width / 2 + RAISE.x - a.left, screen.top + screen.height / 2 + RAISE.y - a.top))
    setFocus(null)
    if (flipped) {
      setFlipped(false)
      onFlip?.(false)
    }
  }, [stowed]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Drop ----
  // Same drop as the handbook (Booklet.tsx): falls from 700px above the desk, slightly
  // askew and tipped so one edge lands first, then bounces and settles. 0.67s.
  // It comes in from above the top of the screen, already solid. (Fading in from right in front
  // of the camera, it was a huge, faint ghost of the pack washing over the whole page for a few
  // frames: a flicker.) The pack art is decoded before the drop, so the first frames don't stall.
  const ENTRY = 560 // px above its landing spot (before perspective) when the drop starts: just off the top of the screen, so it comes into view quickly
  const z = useMotionValue(700)
  const dropY = useMotionValue(-ENTRY)
  const spin = useMotionValue(-9)
  const tip = useMotionValue(12)
  const squash = useMotionValue(1)
  const opacity = useMotionValue(0)
  useEffect(() => {
    const decoded = Promise.all(
      [packImg, crinkleImg].map((src) => {
        const img = new Image()
        img.src = src
        return img.decode().catch(() => undefined)
      }),
    )
    let cancelled = false
    const t = setTimeout(async () => {
      await decoded
      if (cancelled) return
      const FALL = 0.67
      opacity.set(1) // off-screen above, so it simply arrives
      animate(dropY, [-ENTRY, 0], { duration: FALL * 0.46, ease: 'easeIn' })
      animate(spin, [-9, -2, 0], { duration: FALL * 0.9, times: [0, 0.55, 1], ease: 'easeOut' })
      animate(tip, [12, 0, -3, 0], { duration: FALL * 0.95, times: [0, 0.5, 0.7, 1], ease: 'easeOut' })
      // Foil is floppier than card: a slight flex as it lands.
      animate(squash, [1, 1, 0.975, 1.008, 1], { duration: FALL, times: [0, 0.45, 0.55, 0.72, 1] })
      await animate(z, [700, 0, 26, 0, 6, 0], {
        duration: FALL,
        times: [0, 0.46, 0.62, 0.77, 0.89, 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      })
      setPhase('ready')
      onLanded?.()
    }, dropDelay * 1000)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Lighting ----
  // Phone tilt (when the sensor is available) moves the light and tilts the pack slightly.
  // While the pack is waiting to be opened, a glint sweeps across it every few seconds as an
  // invitation to touch it; it stops once tearing starts. (Mobile only: nothing follows the mouse.)
  const lightX = useSpring(0, { stiffness: 60, damping: 18 })
  const lightY = useSpring(0, { stiffness: 60, damping: 18 })
  const sweepX = useMotionValue(GLINT.park.x) // px offset of the sweeping glint
  const sweepY = useMotionValue(GLINT.park.y)
  const inviting = useRef(false)
  useEffect(() => {
    inviting.current = phase === 'ready'
  }, [phase])
  useEffect(() => {
    let lastTilt = -Infinity
    let base: { b: number; g: number } | null = null
    const clamp = (v: number) => Math.max(-1, Math.min(1, v))
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return
      base ??= { b: e.beta, g: e.gamma }
      lightX.set(clamp((e.gamma - base.g) / 22))
      lightY.set(clamp((e.beta - base.b) / 22))
      lastTilt = performance.now()
    }
    window.addEventListener('deviceorientation', onTilt)
    let raf = 0
    let cycleStart = -1
    const loop = (t: number) => {
      // Sweep only while inviting, and not while the phone is actively being tilted.
      if (inviting.current && t - lastTilt > 1200) {
        if (cycleStart < 0) cycleStart = t - GLINT.firstAfter * 1000
        const into = (t - cycleStart) / 1000 - GLINT.firstAfter
        const k = into < 0 ? -1 : (into % GLINT.every) / GLINT.sweep
        if (k >= 0 && k <= 1) {
          const e = k * k * (3 - 2 * k) // smoothstep: eases in and out
          sweepX.set(GLINT.from.x + (GLINT.to.x - GLINT.from.x) * e)
          sweepY.set(GLINT.from.y + (GLINT.to.y - GLINT.from.y) * e)
        } else {
          sweepX.set(GLINT.park.x)
          sweepY.set(GLINT.park.y)
        }
      } else {
        cycleStart = -1
        sweepX.set(GLINT.park.x)
        sweepY.set(GLINT.park.y)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('deviceorientation', onTilt)
      cancelAnimationFrame(raf)
    }
  }, [lightX, lightY, sweepX, sweepY])

  const rotateX = useTransform([lightY, tip], ([l, t]: number[]) => -l * 4 + t)
  const rotateY = useTransform(lightX, (l) => l * 5)
  const rotate = useTransform(spin, (s) => ROTATION + s)
  // The glint is the sweep, plus wherever phone tilt has moved the light.
  const sheenX = useTransform([lightX, sweepX], ([l, s]: number[]) => l * 150 + s)
  const sheenY = useTransform([lightY, sweepY], ([l, s]: number[]) => l * 190 + s)
  const sheen = useMotionTemplate`translate3d(${sheenX}px, ${sheenY}px, 0)`

  // ---- Beckoning corner ----
  // While the pack waits, its top-right corner is creased over (the body is clipped along the
  // crease, and FoilCorner draws the folded-over flap). Gone the moment tearing starts.
  const corner = useMotionValue(0)
  useEffect(() => {
    if (phase !== 'ready') {
      corner.jump(0)
      return
    }
    let stopped = false
    let current: ReturnType<typeof animate> | undefined
    const play = async (run: ReturnType<typeof animate>) => {
      current = run
      await run
    }
    ;(async () => {
      await new Promise((r) => setTimeout(r, CORNER.after * 1000))
      if (stopped) return
      await play(animate(corner, CORNER.rest, { type: 'spring', stiffness: 240, damping: 15 }))
      while (!stopped) {
        await new Promise((r) => setTimeout(r, CORNER.every * 1000))
        if (stopped) return
        await play(
          animate(corner, [CORNER.rest, CORNER.peek, CORNER.peek, CORNER.rest], {
            duration: 1.0,
            times: [0, 0.3, 0.42, 1],
            ease: ['easeOut', 'linear', 'easeInOut'],
          }),
        )
      }
    })()
    return () => {
      stopped = true
      current?.stop()
    }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps
  // The body loses the creased-over corner (only while waiting: the tear sets its own clip).
  useMotionValueEvent(corner, 'change', (c) => {
    if (tear.current || !mainRef.current) return
    mainRef.current.style.clipPath = c < 0.5 ? '' : toClipPath(cornerCut(c))
  })

  // ---- Tear ----
  const toLocal = (clientX: number, clientY: number): Pt => {
    const r = anchorRef.current!.getBoundingClientRect()
    const dx = clientX - (r.left + r.width / 2)
    const dy = clientY - (r.top + r.height / 2)
    const a = (-ROTATION * Math.PI) / 180
    return {
      x: dx * Math.cos(a) - dy * Math.sin(a) + BOX_W / 2,
      y: dx * Math.sin(a) + dy * Math.cos(a) + BOX_H / 2,
    }
  }

  /** Lay out both pieces, the torn edge and the flap fold from the current tear state. */
  const draw = () => {
    const t = tear.current
    const main = mainRef.current!
    const flap = flapRef.current!
    if (!t || t.path.length < 2) return
    let cut: Pt[]
    let hinge: Pt | null = null
    if (t.exited) {
      cut = t.path
    } else {
      // Hinge from the tip, square to the tear, out to the edge on the flap's side.
      const d = norm(sub(t.tip, t.path[0]))
      const sides = t.side ? [t.side] : ([1, -1] as const)
      let best: { s: 1 | -1; H: Pt; small: Pt[]; big: Pt[] } | null = null
      for (const s of sides) {
        const H = exitPoint(R, t.tip, mul(perp(d), s))
        const [a, b] = splitRect(R, [...t.path, H])
        const [small, big] = area(a) < area(b) ? [a, b] : [b, a]
        if (!best || area(small) < area(best.small)) best = { s, H, small, big }
      }
      hinge = best!.H
      cut = [...t.path, hinge]
      if (!t.side && len(sub(t.tip, t.path[0])) > 28) t.side = best!.s
    }
    const [a, b] = splitRect(R, cut)
    const [flapPoly, mainPoly] = area(a) < area(b) ? [a, b] : [b, a]
    t.flapRatio = area(flapPoly) / PACK_AREA
    t.flapCentre = centroid(flapPoly)
    t.mainCentre = centroid(mainPoly)
    main.style.clipPath = toClipPath(mainPoly)
    flap.style.display = 'block'

    // Fold the flap back over the hinge (towards the camera)…
    if (hinge) {
      const u = norm(sub(hinge, t.tip))
      const w = sub(centroid(flapPoly), t.tip)
      const sign = u.x * w.y - u.y * w.x > 0 ? 1 : -1
      t.fold = { tip: t.tip, u, up: mul(norm(sub(t.tip, t.path[0])), -1), sign }
      flap.style.transformOrigin = `${t.tip.x}px ${t.tip.y}px`
      flap.style.transform = `rotate3d(${u.x}, ${u.y}, 0, ${sign * t.theta}deg)`
    }
    // …and curl it: the strip is cut into sections across its length (lines parallel to the
    // hinge), each hinged on the last and folding a little further, so it bends like foil
    // rather than swinging as one flat plane.
    const fold = t.fold
    if (fold) {
      const along = (q: Pt) => (q.x - fold.tip.x) * fold.up.x + (q.y - fold.tip.y) * fold.up.y
      const reach = Math.max(1, ...flapPoly.map(along))
      const cuts = FLAP_SECTIONS_AT.map((f) => add(fold.tip, mul(fold.up, reach * f)))
      const bend = t.theta * FLAP_CURL
      for (let i = 0; i < FLAP_SECTIONS; i++) {
        let poly = flapPoly
        if (i > 0) poly = clipHalf(poly, cuts[i - 1], fold.up, 1) // beyond the previous cut
        if (i < FLAP_SECTIONS - 1) poly = clipHalf(poly, cuts[i], fold.up, -1) // before the next
        sectionRefs.current[i]!.style.clipPath = poly.length >= 3 ? toClipPath(poly) : 'polygon(0 0, 0 0, 0 0)'
        // Inside of the foil shows once this section has turned past upright.
        backRefs.current[i]!.style.opacity = t.theta + bend * i > 90 ? '1' : '0'
        if (i > 0) {
          const k = kinkRefs.current[i - 1]!
          k.style.transformOrigin = `${cuts[i - 1].x}px ${cuts[i - 1].y}px`
          k.style.transform = `rotate3d(${fold.u.x}, ${fold.u.y}, 0, ${fold.sign * bend}deg)`
        }
      }
    }

    const pts = t.path.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
    edgeLightRef.current!.setAttribute('points', pts)
    edgeShadeRef.current!.setAttribute('points', pts)
  }

  /** Extend the tear towards `f`, a segment at a time, always heading (roughly) straight down. */
  const advance = (f: Pt) => {
    const t = tear.current!
    for (let guard = 0; guard < 80 && !t.exited && dist(f, t.tip) > TEAR.step; guard++) {
      const want = towardsDown(norm(sub(f, t.tip)))
      if (!want) break // the target is above the tip: foil doesn't tear back up
      t.dir = turnTowards(t.dir, want, TEAR.maxTurn)
      let next = add(t.tip, mul(t.dir, TEAR.step))
      if (!inside(R, next)) {
        next = exitPoint(R, t.tip, t.dir)
        t.exited = true
        t.tip = next
        t.path.push(next)
        break
      }
      t.tip = next
      t.path.push(add(next, mul(perp(t.dir), (Math.random() * 2 - 1) * TEAR.jag)))
    }
    if (!t.exited) t.theta = Math.min(150, 14 + t.flapRatio * 600)
  }

  const grab = useRef<{ finger: Pt; tipY: number; tipX: number } | null>(null)
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null)
  const auto = useRef(false)
  const clearIdle = () => {
    if (idle.current) clearTimeout(idle.current)
    idle.current = null
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if ((phase !== 'ready' && phase !== 'tearing') || auto.current) return
    const p = toLocal(e.clientX, e.clientY)
    const t = tear.current
    grab.current = { finger: p, tipY: t ? t.tip.y : R.y0, tipX: t ? t.tip.x : p.x }
    dragging.current = true
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current || auto.current || !grab.current) return
    const p = toLocal(e.clientX, e.clientY)
    const g = grab.current
    const dy = p.y - g.finger.y
    if (!tear.current) {
      if (dy < TEAR.startAfter) return
      // The tear starts at the top edge, above where the finger went down.
      const x = Math.min(R.x1 - TEAR.edgeMargin, Math.max(R.x0 + TEAR.edgeMargin, g.tipX))
      const start = { x, y: R.y0 }
      tear.current = { path: [start], tip: start, dir: { x: 0, y: 1 }, side: 0, exited: false, theta: 14, flapRatio: 0 }
      g.tipX = x
      setPhase('tearing')
      onTearStart?.()
    }
    // The tip follows the finger's downward travel; sideways movement only nudges it.
    advance({ x: g.tipX + (p.x - g.finger.x) * 0.35, y: g.tipY + dy })
    draw()
    if (tear.current.exited) return void finish()
    // Finger held still mid-tear: carry on automatically.
    clearIdle()
    idle.current = setTimeout(autoTear, TEAR.idleMs)
  }

  const onPointerUp = () => {
    if (!dragging.current) return
    dragging.current = false
    clearIdle()
    if (tear.current && !tear.current.exited) autoTear()
  }

  /** The user stopped: finish tearing down to the bottom edge by itself, then reveal. */
  const autoTear = () => {
    const t = tear.current
    if (!t || t.exited || auto.current) return
    auto.current = true
    dragging.current = false
    clearIdle()
    const fromY = t.tip.y
    const toY = R.y1 + TEAR.step * 2
    const duration = Math.min(0.75, Math.max(0.28, (toY - fromY) / TEAR.autoSpeed))
    animate(0, 1, {
      duration,
      ease: [0.4, 0, 0.8, 0.6], // gathers pace as it rips
      onUpdate: (v) => {
        advance({ x: t.tip.x + t.dir.x * TEAR.step, y: fromY + (toY - fromY) * v })
        draw()
      },
      onComplete: () => finish(),
    })
  }

  /** Rip the rest of the way, slide both wrapper pieces off the sides, reveal the card. */
  const finish = async () => {
    const t = tear.current
    if (!t || finishing.current) return
    finishing.current = true
    dragging.current = false
    clearIdle()
    setPhase('torn')
    while (!t.exited) advance(add(t.tip, mul(t.dir, 40)))
    draw()
    // Each piece leaves towards its own side of the screen: the strip one way, the body the other.
    const side = (t.flapCentre?.x ?? BOX_W) >= (t.mainCentre?.x ?? 0) ? 1 : -1
    const off = 470 // px: well past the screen edge
    const leave = { duration: 0.65, ease: [0.45, 0, 0.75, 0.35] as const }
    // (The strip stays folded as it is, inside of the foil showing; it doesn't flip back.)
    const gone = Promise.all([
      animate(flapWrapRef.current!, { x: side * off, rotate: side * 9 }, leave),
      animate(mainRef.current!, { x: -side * off, rotate: -side * 5 }, { ...leave, delay: 0.08 }),
      animate(edgeRef.current!, { x: -side * off, rotate: -side * 5 }, { ...leave, delay: 0.08 }),
    ])
    // The card only starts to grow once both wrapper pieces are completely clear of it.
    await gone
    setCardOut(true)
    onTorn?.()
  }

  return (
    <div
      ref={anchorRef}
      className="absolute"
      style={{ left: '50%', top: 'calc(50% + 84px)', width: 0, height: 0, perspective: 1100, perspectiveOrigin: '0 0' }}
    >
      <motion.div
        className="absolute"
        style={{
          left: -BOX_W / 2,
          top: -BOX_H / 2,
          width: BOX_W,
          height: BOX_H,
          z,
          y: dropY,
          rotateX,
          rotateY,
          rotate,
          scaleY: squash,
          opacity,
          transformStyle: 'preserve-3d',
        }}
      >
        <Card
          out={cardOut}
          flipped={flipped}
          focus={focus}
          stow={stow && away && gone ? gone : stow && raised && raise ? raise : stow}
          stowed={!!stow}
          raised={raised}
          away={away}
          onRaise={onRaise}
          locked={cardLocked}
          cardRef={cardRef}
          onFlip={flipCard}
        />

        {/* Pack body (what's left after the tear). */}
        <div ref={mainRef} className="absolute inset-0" style={{ transform: 'translateZ(0.5px)' }}>
          <img src={packImg} alt="" draggable={false} className="absolute inset-0 size-full select-none" />
          <Sheen transform={sheen} />
        </div>

        {/* The beckoning corner's folded-over flap. */}
        <FoilCorner size={corner} />

        {/* Torn edge: a bright lip with a soft shadow under it. */}
        <svg
          ref={edgeRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={BOX_W}
          height={BOX_H}
          style={{ transform: 'translateZ(0.8px)' }}
        >
          <polyline ref={edgeShadeRef} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={2.6} transform="translate(0.8 1)" />
          <polyline ref={edgeLightRef} fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth={1.1} strokeLinejoin="round" />
        </svg>

        {/* The torn-off flap. */}
        <div ref={flapWrapRef} className="pointer-events-none absolute inset-0" style={{ transformStyle: 'preserve-3d' }}>
          <div ref={flapRef} className="absolute inset-0" style={{ display: 'none', transformStyle: 'preserve-3d' }}>
            {/* Sections nest: each one's hinge (kink) carries every section beyond it. */}
            {(function nest(i: number): React.ReactNode {
              return (
                <>
                  <div ref={(el) => void (sectionRefs.current[i] = el)} className="absolute inset-0">
                    <img src={packImg} alt="" draggable={false} className="absolute inset-0 size-full select-none" />
                    <Sheen transform={sheen} />
                    {/* Inside of the foil: plain, slightly duller silver (seen once folded past upright). */}
                    <div
                      ref={(el) => void (backRefs.current[i] = el)}
                      className="absolute inset-0"
                      style={{
                        opacity: 0,
                        background: 'linear-gradient(160deg, #c9ccd0 0%, #9a9da1 38%, #d6d9dc 62%, #8f9296 100%)',
                      }}
                    />
                  </div>
                  {i < FLAP_SECTIONS - 1 && (
                    <div
                      ref={(el) => void (kinkRefs.current[i] = el)}
                      className="absolute inset-0"
                      style={{ transformStyle: 'preserve-3d' }}
                    >
                      {nest(i + 1)}
                    </div>
                  )}
                </>
              )
            })(0)}
          </div>
        </div>

        {/* Hit area: a little larger than the pack so edges are easy to grab. */}
        {phase !== 'torn' && (
          <div
            className="absolute"
            style={{ inset: -TEAR.startReach, touchAction: 'none', transform: 'translateZ(2px)', pointerEvents: 'auto' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          />
        )}

        <TearHint visible={phase === 'ready'} />
      </motion.div>
    </div>
  )
}

/** Moving highlight, masked by the crinkle map so it only catches relief. */
function Sheen({ transform }: { transform: ReturnType<typeof useMotionTemplate> }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        maskImage: `url(${crinkleImg})`,
        WebkitMaskImage: `url(${crinkleImg})`,
        maskSize: '100% 100%',
        WebkitMaskSize: '100% 100%',
      }}
    >
      <motion.div
        className="absolute"
        style={{
          left: '-100%',
          top: '-100%',
          width: '300%',
          height: '300%',
          transform,
          background:
            'linear-gradient(115deg, rgba(255,255,255,0) 36%, rgba(255,255,255,0.28) 45%, rgba(255,255,255,0.95) 49.5%, rgba(255,255,255,0.28) 54%, rgba(255,255,255,0) 64%)',
        }}
      />
    </div>
  )
}

/**
 * "Swipe to tear" ring at the top-right corner, slowly turning. Art: Honeypot/_assets/radialprompt.svg
 * (92 × 92, Commie Red), tucked under the pack: centred 12px left of and 12px below its top-right
 * corner, turning anticlockwise.
 */
const HINT = 92
function TearHint({ visible }: { visible: boolean }) {
  const { high } = useContrast() // Black Tape in high contrast, like the page's print
  return (
    <motion.img
      src={high ? swipeToTearBlack : swipeToTear}
      alt="Swipe to tear"
      draggable={false}
      className="pointer-events-none absolute select-none"
      width={HINT}
      height={HINT}
      // z: just beneath the foil, so the pack overlaps it (set via Motion; a transform string
      // would be overwritten by its rotate).
      style={{ left: R.x1 - 12 - HINT / 2, top: R.y0 + 12 - HINT / 2, z: -1 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: visible ? 1 : 0, rotate: -360 }} // anticlockwise
      transition={{ opacity: { duration: 0.4, delay: visible ? 0.3 : 0 }, rotate: { duration: 14, ease: 'linear', repeat: Infinity } }}
    />
  )
}

/**
 * The card inside the pack. While in the pack it's scaled down to fit inside the foil and
 * follows the pack's 3° turn; once out it grows to Figma's size (354 × 480), straightens up and
 * settles where Figma places it (centre 29px above the pack's). Tap to flip: while it shows its
 * back it lifts slightly and moves to the centre of the screen (`focus`); flipping back returns it.
 */
const IN_PACK_SCALE = 0.72
const CARD_REST_Y = -29
const CARD_LIFT = 1.1 // flipped: lifted up toward the camera (as wide as the screen allows)
// The card's shadow lies on the page (it isn't carried up with the card): lit from the top left,
// it's a tight contact shadow while the card lies on the page, and slides off, spreads, softens
// and fades as the card lifts toward the camera. `lift`: 0 on the page … 1 flipped up close.
const CARD_SHADOW = {
  ink: 'rgb(38, 22, 14)', // warm dark: it falls on cream paper
  contact: { x: 1.5, y: 4, blur: 5, opacity: 0.5 },
  ambient: { x: 4, y: 12, blur: 16, opacity: 0.32 },
  lifted: { x: 26, y: 50, blur: 26, opacity: 0.42 }, // the ambient layer, card up close
}
/** Where "I'm ready" tucks the card: offset from the screen's bottom centre, and its turn. */
// x: Figma has +17, but the 2° turn already pushes the visible top strip ~7px right of the
// card's centre, so it read off-centre. -7 puts what you see on the screen's centre (user, 2026-11-25).
// out: px further down that takes it off the screen altogether (95px of it shows when tucked).
const STOW = { x: -7, below: 145, turn: 2, out: 140 }
/** Raised again over the Ask card: centre this far below the screen's centre (same x and turn). */
const RAISE = { x: 17, y: 40 } // exactly as Figma
function Card({
  out,
  flipped,
  focus,
  stow,
  stowed,
  raised,
  away,
  onRaise,
  locked,
  cardRef,
  onFlip,
}: {
  out: boolean
  flipped: boolean
  focus: Pt | null
  stow: Pt | null
  stowed: boolean
  raised: boolean
  away: boolean
  onRaise?: () => void
  locked: boolean
  cardRef: React.RefObject<HTMLButtonElement | null>
  onFlip: () => void
}) {
  // "Your tactic:" is added only once the card has come to rest in its tucked-away spot.
  const [labelled, setLabelled] = useState(false)
  // The first growth out of the pack has its own, softer curve.
  const [grown, setGrown] = useState(false)
  // Tucked away it can be tapped (once at rest) to bring it back up; otherwise tap flips it.
  // Tucked away: a tap brings it back up. Raised (or before it's tucked): a tap flips it.
  const tappable = stowed ? labelled && !away : out && !locked
  // Where the card sits (and its shadow under it, at page scale while it's lifted up close).
  const place = !out
    ? { scale: IN_PACK_SCALE, rotate: 0, x: 0, y: 0 }
    : stow
      ? { scale: 1, rotate: STOW.turn - ROTATION, x: stow.x, y: stow.y }
      : focus
        ? { scale: CARD_LIFT, rotate: -ROTATION, x: focus.x, y: focus.y }
        : { scale: 1, rotate: -ROTATION, x: 0, y: CARD_REST_Y }
  // Eases into place with no overshoot (no bounce past its resting size).
  const transition =
    out && !grown
      ? { duration: 0.85, ease: [0.65, 0, 0.25, 1] as const } // out of the pack: eases in, glides to size
      : !stow
        ? { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const }
        : labelled
          ? { duration: 0.6, ease: [0.4, 0, 0.2, 1] as const } // up over the Ask card / back down
          : { duration: 0.75, ease: [0.6, 0, 0.2, 1] as const } // the first tuck away
  const lift = useMotionValue(0)
  const target = focus ? 1 : stow && raised ? 0.35 : 0
  useEffect(() => {
    const run = animate(lift, target, transition)
    return () => run.stop()
  }, [target]) // eslint-disable-line react-hooks/exhaustive-deps
  // The flip, so the shadow narrows as the card turns edge-on and widens again.
  const turn = useMotionValue(0)
  const edgeOn = useTransform(turn, (r: number) => Math.max(0.04, Math.abs(Math.cos((r * Math.PI) / 180))))
  const { contact, ambient, lifted } = CARD_SHADOW
  const mix = (a: number, b: number) => (k: number) => a + (b - a) * k
  const ambientX = useTransform(lift, mix(ambient.x, lifted.x))
  const ambientY = useTransform(lift, mix(ambient.y, lifted.y))
  const ambientBlur = useTransform(lift, (k: number) => `blur(${mix(ambient.blur, lifted.blur)(k)}px)`)
  const ambientOpacity = useTransform(lift, mix(ambient.opacity, lifted.opacity))
  const contactOpacity = useTransform(lift, (k: number) => contact.opacity * Math.max(0, 1 - k * 4))
  const box = { left: (BOX_W - CARD_W) / 2, top: (BOX_H - CARD_H) / 2, width: CARD_W, height: CARD_H }
  return (
    <>
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={box}
      initial={false}
      animate={{ ...place, scale: focus ? 1 : place.scale }}
      transition={transition}
    >
      <motion.div className="absolute inset-0" style={{ scaleX: edgeOn }}>
        <motion.div
          className="absolute inset-0"
          style={{ x: ambientX, y: ambientY, filter: ambientBlur, opacity: ambientOpacity }}
        >
          <CardSilhouette />
        </motion.div>
        <motion.div
          className="absolute inset-0"
          style={{ x: contact.x, y: contact.y, filter: `blur(${contact.blur}px)`, opacity: contactOpacity }}
        >
          <CardSilhouette />
        </motion.div>
      </motion.div>
    </motion.div>
    <motion.button
      ref={cardRef}
      onAnimationComplete={() => {
        if (out && !grown) setGrown(true)
        if (stow) setLabelled(true)
      }}
      type="button"
      aria-label={stowed && !raised ? 'Show your tactic' : flipped ? 'Show the front of the card' : 'Flip the card'}
      disabled={!tappable}
      className={`absolute ${tappable ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}`}
      style={{ ...box, perspective: 1100 }}
      initial={false}
      animate={place}
      transition={transition}
      whileTap={tappable ? { scale: 0.98 } : undefined}
      onClick={tappable ? (stowed && !raised ? onRaise : onFlip) : undefined}
    >
      <TacticCard flipped={flipped} labelled={labelled} turn={turn} shadow={false} />
    </motion.button>
    </>
  )
}

/** The card's exact outline (from its art), in shadow ink. Blur goes on a parent: a filter on the masked element itself would be cut off by the mask. */
function CardSilhouette() {
  const mask = `url(${CARD_SHAPE}) center / contain no-repeat`
  return <div className="absolute inset-0" style={{ background: CARD_SHADOW.ink, mask, WebkitMask: mask }} />
}

/** The pack box minus the creased-over corner (a triangle `s` px along each edge from R's corner). */
function cornerCut(s: number): Pt[] {
  // The crease runs from (R.x1 - s, R.y0) to (R.x1, R.y0 + s); extend it to the box's own edges.
  const k = R.x1 - s - R.y0 // crease: x - y = k
  return [
    { x: 0, y: 0 },
    { x: k, y: 0 },
    { x: BOX_W, y: BOX_W - k },
    { x: BOX_W, y: BOX_H },
    { x: 0, y: BOX_H },
  ]
}

/**
 * The creased corner: the pack's top-right corner folded over along a diagonal towards the
 * reader, showing the duller inside of the foil, with a bright crease, a faint second bend part
 * way across (foil kinks, it doesn't curl), and the flap's soft shadow on the pack beneath.
 */
function FoilCorner({ size }: { size: MotionValue<number> }) {
  const geo = (s: number) => {
    const a = { x: R.x1 - s, y: R.y0 } // crease ends
    const b = { x: R.x1, y: R.y0 + s }
    const t = { x: R.x1 - s, y: R.y0 + s } // the corner's tip, folded over
    return { a, b, t }
  }
  const flap = useTransform(size, (s: number) => {
    if (s < 0.5) return ''
    const { a, b, t } = geo(s)
    const bow = s * 0.06 // the flap's free edges bow out a touch
    return `M${a.x},${a.y} Q${a.x - bow},${(a.y + t.y) / 2} ${t.x},${t.y} Q${(b.x + t.x) / 2},${b.y + bow} ${b.x},${b.y} Z`
  })
  const shadow = useTransform(size, (s: number) => {
    if (s < 0.5) return ''
    const { a, b, t } = geo(s)
    return `M${a.x},${a.y} L${t.x - s * 0.08},${t.y + s * 0.12} L${b.x},${b.y} Z`
  })
  const crease = useTransform(size, (s: number) => {
    if (s < 0.5) return ''
    const { a, b } = geo(s)
    return `M${a.x},${a.y} L${b.x},${b.y}`
  })
  const kink = useTransform(size, (s: number) => {
    if (s < 0.5) return ''
    const { a, b, t } = geo(s)
    const f = 0.55 // part way from the crease to the tip
    return `M${a.x + (t.x - a.x) * f},${a.y + (t.y - a.y) * f} L${b.x + (t.x - b.x) * f},${b.y + (t.y - b.y) * f}`
  })
  const visible = useTransform(size, (s: number) => (s < 0.5 ? 'hidden' : 'visible'))
  return (
    <motion.svg
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-visible"
      width={BOX_W}
      height={BOX_H}
      style={{ visibility: visible, transform: 'translateZ(0.6px)' }}
    >
      <defs>
        <filter id="foil-corner-shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        {/* Inside of the foil: duller silver, lit along the crease, darker towards the tip. */}
        <linearGradient id="foil-corner-back" x1="1" y1="0" x2="0.2" y2="0.8">
          <stop offset="0" stopColor="#dcdfe2" />
          <stop offset="0.35" stopColor="#a6a9ad" />
          <stop offset="0.7" stopColor="#c4c7ca" />
          <stop offset="1" stopColor="#7c7f83" />
        </linearGradient>
      </defs>
      <motion.path d={shadow} fill="rgba(0,0,0,0.5)" filter="url(#foil-corner-shadow)" />
      <motion.path d={flap} fill="url(#foil-corner-back)" />
      <motion.path d={kink} stroke="rgba(255,255,255,0.45)" strokeWidth={0.8} fill="none" />
      <motion.path d={crease} stroke="rgba(255,255,255,0.9)" strokeWidth={1.1} strokeLinecap="round" fill="none" />
    </motion.svg>
  )
}
