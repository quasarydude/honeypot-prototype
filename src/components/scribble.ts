import { layStamps, placeholderTip, rng, tintTip, type BrushSettings, type Pt, type Stamp } from './ask/brush.ts'

/**
 * The house scribble: one textured marker stroke snaking down the screen like a hand
 * scribbling (see brush.ts for the stamp engine). Shared by the splash reveal and the round
 * start screen so they feel like the same hand.
 *
 * Brush tip: a generated STAND-IN (placeholderTip) until the real one is supplied. To use a
 * real tip, set BRUSH_TIP to its imported URL (PNG with transparency, or Procreate-style
 * white-on-black greyscale).
 */
export const BRUSH_TIP: string | null = null

export const SLICES = 15
export const DRAW = 0.95 // s: painting it on
export const ERASE = 0.7 // s: wiping it off
// The scribble's passes are turned this far (degrees; negative = anticlockwise, rising to the right) across the screen.
export const TURN = -9

export const EASE_IN = [0.42, 0, 0.88, 0.55] as const // gathers pace towards the bottom
export const EASE_OUT = [0.12, 0.45, 0.58, 1] as const // EASE_IN played backwards: for the rewind


/** The brush, relative to the height of one pass (band). */
export function brushFor(band: number): BrushSettings {
  return {
    // Only just wider than a pass: neighbouring passes overlap into a near-solid fill, and
    // where two drift apart a thin, tapering sliver of what's behind shows between them.
    size: band * 1.13, // (1.1 left the slivers about twice as wide as wanted)
    spacing: 0.12, // fewer overlaps, so the tip's streaks survive
    flow: [0.55, 0.85],
    sizeJitter: 0.08,
    scatter: 4,
    rotationJitter: 3,
    followPath: true, // the tip's streaks drag along each pass
  }
}

/**
 * The snaking path, drawn like a hand scribbling: SLICES chunky passes, alternating direction,
 * each running the full width (turning off-screen). Each pass is its own gesture: its own slant
 * and a gentle bow across the screen, and slightly uneven spacing from the last.
 * Human error, on purpose: neighbouring passes aren't quite parallel, so here and there they
 * drift apart and a thin horizontal sliver shows between them, tapering to nothing as they meet
 * again, like two marker bars laid side by side.
 */
export function snake(w: number, h: number, reach: number): Pt[] {
  const rand = rng(11)
  const band = h / SLICES
  const pts: Pt[] = []
  for (let i = 0; i < SLICES; i++) {
    const y = band * (i + 0.5 + (rand() - 0.5) * 0.12) // uneven spacing
    const ltr = i % 2 === 0
    const x0 = ltr ? -reach : w + reach
    const x1 = ltr ? w + reach : -reach
    const slant = (rand() - 0.5) * band * 0.8 // end to end: up to ±0.4 bands
    const bow = (rand() - 0.5) * band * 0.3 // a slight sag or arch across the pass
    const steps = Math.ceil(Math.abs(x1 - x0) / 24)
    for (let st = 0; st <= steps; st++) {
      const t = st / steps
      const wobble = st === 0 || st === steps ? 0 : (rand() - 0.5) * 3
      pts.push({ x: x0 + (x1 - x0) * t, y: y + slant * (t - 0.5) + bow * Math.sin(Math.PI * t) + wobble })
    }
  }
  return pts
}

/**
 * Every stamp of the scribble for a w × h screen. The brush presses a little harder (wider)
 * along the top and bottom edges, so no strip shows along the screen's edge, and over any
 * `keep` rows (e.g. lines of text, [top, bottom] in px), so a sliver never cuts through them.
 */
export function scribbleStamps(w: number, h: number, keep: [number, number][] = []) {
  // The passes are turned TURN° about the screen's centre, so they're laid out over the larger
  // area the turned screen needs (plus a pass top and bottom), then turned into place.
  const a = (TURN * Math.PI) / 180
  const [c, sn] = [Math.cos(a), Math.sin(a)]
  const [ac, as] = [Math.abs(c), Math.abs(sn)]
  const H0 = w * as + h * ac
  const H = H0 + (2 * H0) / SLICES
  const band = H / SLICES
  // The turned screen just touches the turned area's sides at its corners, so the passes run a
  // couple of passes' width further each side: every turn of the hand happens well off-screen.
  const W = w * ac + h * as + band * 4
  const brush = brushFor(band)
  const path = snake(W, H, brush.size / 2 + 10).map(({ x, y }) => {
    const [dx, dy] = [x - W / 2, y - H / 2]
    return { x: w / 2 + dx * c - dy * sn, y: h / 2 + dx * sn + dy * c }
  })
  const stamps = layStamps(path, brush)
  const rows: [number, number][] = [[-band, band], [h - band, h + band], ...keep.map(([a, b]): [number, number] => [a - band * 0.6, b + band * 0.6])]
  for (const s of stamps) if (rows.some(([a, b]) => s.y >= a && s.y <= b)) s.size *= 1.4
  return stamps
}

/**
 * The rewind's eraser: a solid round tip used at full strength, a little wider than the brush.
 * (Erasing with the textured paint tip itself can't fully clear: its streaks and grainy rim are
 * partly see-through, so faint streaks and speckle were left behind on the page.)
 */
export function eraserTip(px = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.beginPath()
  g.arc(px / 2, px / 2, px / 2 - 1, 0, Math.PI * 2)
  g.fill()
  return c
}

/** The same stamps, as eraser stamps: full strength, `grow`× their size. */
export function asEraser(stamps: Stamp[], grow: number): Stamp[] {
  return stamps.map((st) => ({ ...st, alpha: 1, size: st.size * grow }))
}

/**
 * The rewind lifts the page off in two layers on the same path backwards:
 *  - the leading edge is the textured marker tip itself (full strength, a touch wider), so
 *    what you see retreating has the draw-on's grainy rim and dragged streaks;
 *  - a solid eraser, a little smaller than the tip's core-plus-rim, follows `lag` stamps
 *    (≈3 brush widths) behind, clearing the see-through streaks the textured tip leaves.
 * Its edge sits inside the textured one, so the boundary you see stays grainy; what little
 * speckle is left at the very outside is cleared when the rewind ends.
 */
export const REWIND = { edge: 1.1, clean: 0.85, lag: 25 }

/**
 * Hand rhythm: when each stamp goes down, as a 0–1 fraction of the whole stroke. A wrist whips
 * through the middle of each pass and slows into the turn at the screen's edge; the turn itself
 * (off-screen) is quick. Returns cumulative times, one per stamp.
 */
export function rhythm(stamps: { x: number }[], w: number) {
  const cum = new Float32Array(stamps.length)
  let total = 0
  for (let i = 0; i < stamps.length; i++) {
    const x = stamps[i].x
    const onScreen = x >= 0 && x <= w
    const nearEdge = onScreen ? 1 - Math.sin((Math.PI * x) / w) : 0 // 0 mid-screen → 1 at the edges
    total += onScreen ? 0.7 + nearEdge * 0.9 : 0.3
    cum[i] = total
  }
  for (let i = 0; i < cum.length; i++) cum[i] /= total
  return cum
}

/** How many stamps are down at overall progress v (0–1), following the rhythm. */
export function stampsAt(cum: Float32Array, v: number) {
  let lo = 0
  let hi = cum.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= v) lo = mid + 1
    else hi = mid
  }
  return lo
}

export function loadTip(): Promise<HTMLCanvasElement> {
  // The tip only shapes the mask, so its colour doesn't matter.
  if (!BRUSH_TIP) return Promise.resolve(tintTip(placeholderTip(), '#000'))
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(tintTip(img, '#000'))
    img.onerror = reject
    img.src = BRUSH_TIP
  })
}
