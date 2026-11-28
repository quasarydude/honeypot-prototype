/**
 * A small stamp-based brush engine, the way Procreate's works under the hood: a brush-tip image
 * is stamped over and over along a path, each stamp jittered in size, angle, position and
 * opacity ("flow"). Overlapping stamps build up density, so the stroke gets a solid core with
 * grainy, broken edges and texture wherever the tip's alpha is uneven.
 *
 * Drawing is incremental: each frame only the stamps between the last progress and the new one
 * are drawn, so even a full-screen stroke costs a few dozen drawImage calls per frame.
 */

export type Pt = { x: number; y: number }

export type BrushSettings = {
  /** Stamp diameter in px. */
  size: number
  /** Distance between stamps, as a fraction of the size (Procreate's "spacing"). */
  spacing: number
  /** Per-stamp opacity range (Procreate's "flow"). */
  flow: [number, number]
  /** Random size change, ± fraction. */
  sizeJitter: number
  /** Random sideways offset, ± px. */
  scatter: number
  /** Random rotation of the tip, ± degrees. */
  rotationJitter: number
  /** Turn the tip to follow the stroke direction (so its streaks drag along the stroke). */
  followPath: boolean
}

export type Stamp = { x: number; y: number; size: number; angle: number; alpha: number }

/** Seeded random, so the stroke is identical every time it's drawn. */
export function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

/** Lay stamps evenly along a polyline (by arc length), with the brush's jitter. */
export function layStamps(points: Pt[], brush: BrushSettings, seed = 11): Stamp[] {
  const rand = rng(seed)
  const step = Math.max(1, brush.size * brush.spacing)
  const out: Stamp[] = []
  let carry = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const len = Math.hypot(dx, dy)
    if (!len) continue
    const nx = -dy / len // normal, for scatter
    const ny = dx / len
    const heading = brush.followPath ? Math.atan2(dy, dx) : 0
    for (let d = carry; d < len; d += step) {
      const t = d / len
      const off = (rand() * 2 - 1) * brush.scatter
      out.push({
        x: a.x + dx * t + nx * off,
        y: a.y + dy * t + ny * off,
        size: brush.size * (1 + (rand() * 2 - 1) * brush.sizeJitter),
        angle: heading + ((rand() * 2 - 1) * brush.rotationJitter * Math.PI) / 180,
        alpha: brush.flow[0] + rand() * (brush.flow[1] - brush.flow[0]),
      })
    }
    carry = (carry - len) % step
    if (carry < 0) carry += step
  }
  return out
}

/** Draw stamps [from, to) onto ctx with the given (pre-tinted) tip. `scale` = canvas pixel ratio. */
export function drawStamps(
  ctx: CanvasRenderingContext2D,
  tip: CanvasImageSource,
  stamps: Stamp[],
  from: number,
  to: number,
  scale = 1,
) {
  for (let i = from; i < to; i++) {
    const s = stamps[i]
    ctx.globalAlpha = s.alpha
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.translate(s.x, s.y)
    ctx.rotate(s.angle)
    ctx.drawImage(tip, -s.size / 2, -s.size / 2, s.size, s.size)
  }
  ctx.globalAlpha = 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)
}

/**
 * Turn a brush-tip image into a tinted stamp. Accepts either a tip with transparency, or an
 * opaque greyscale "shape source" like Procreate's (white = paint, black = none): if the image
 * has no transparency, its brightness becomes the alpha.
 */
export function tintTip(img: CanvasImageSource & { width: number; height: number }, colour: string, px = 256) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, px, px)
  const data = g.getImageData(0, 0, px, px)
  const d = data.data
  let opaque = true
  for (let i = 3; i < d.length; i += 4 * 97) if (d[i] < 250) opaque = false
  if (opaque) {
    for (let i = 0; i < d.length; i += 4) {
      d[i + 3] = (d[i] + d[i + 1] + d[i + 2]) / 3
      d[i] = d[i + 1] = d[i + 2] = 255
    }
    g.putImageData(data, 0, 0)
  }
  // Keep the tip's alpha, swap its colour for the paint colour.
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = colour
  g.fillRect(0, 0, px, px)
  return c
}

/**
 * STAND-IN brush tip until the real one arrives: a firm round marker nib. A solid core, a thin
 * grainy rim that breaks up at the very edge, and streaks running across it (they line up with
 * the stroke when the brush follows the path, like ink dragged by a felt nib).
 * Returned white-on-transparent, ready for tintTip.
 */
export function placeholderTip(px = 256) {
  const c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')!
  const rand = rng(3)
  const r = px / 2
  g.fillStyle = '#fff'
  // Solid core.
  g.beginPath()
  g.arc(r, r, r * 0.8, 0, Math.PI * 2)
  g.fill()
  // Grainy rim: dense at the core's edge, breaking up towards the outside.
  for (let i = 0; i < 7000; i++) {
    const a = rand() * Math.PI * 2
    const d = r * (0.78 + Math.pow(rand(), 1.6) * 0.2)
    g.globalAlpha = 0.35 + rand() * 0.65
    g.beginPath()
    g.arc(r + Math.cos(a) * d, r + Math.sin(a) * d, 0.6 + rand() * 1.6, 0, Math.PI * 2)
    g.fill()
  }
  // Streaks across the nib (lighter lines), so the ink drags.
  g.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 22; i++) {
    g.globalAlpha = 0.12 + rand() * 0.28
    g.fillRect(0, r - r * 0.9 + rand() * r * 1.8, px, 0.8 + rand() * 2.2)
  }
  return c
}
