/**
 * 2D geometry for tearing the foil pack. All coordinates are in the pack box's own pixels
 * (before its on-screen rotation). The pack body is the rectangle `R`.
 */

export type Pt = { x: number; y: number }
export type Rect = { x0: number; y0: number; x1: number; y1: number }

export const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y })
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
export const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k })
export const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
export const len = (a: Pt) => Math.hypot(a.x, a.y)
export const dist = (a: Pt, b: Pt) => len(sub(a, b))
export const norm = (a: Pt): Pt => {
  const l = len(a)
  return l < 1e-6 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l }
}
export const perp = (a: Pt): Pt => ({ x: -a.y, y: a.x })

export const inside = (R: Rect, p: Pt) => p.x > R.x0 && p.x < R.x1 && p.y > R.y0 && p.y < R.y1

/** Nearest point on the rectangle's edge, the inward normal there, and the distance to it. */
export function nearestEdge(R: Rect, p: Pt) {
  const cx = Math.min(R.x1, Math.max(R.x0, p.x))
  const cy = Math.min(R.y1, Math.max(R.y0, p.y))
  const options = [
    { pt: { x: cx, y: R.y0 }, normal: { x: 0, y: 1 } },
    { pt: { x: cx, y: R.y1 }, normal: { x: 0, y: -1 } },
    { pt: { x: R.x0, y: cy }, normal: { x: 1, y: 0 } },
    { pt: { x: R.x1, y: cy }, normal: { x: -1, y: 0 } },
  ]
  let best = options[0]
  for (const o of options) if (dist(o.pt, p) < dist(best.pt, p)) best = o
  return { ...best, dist: dist(best.pt, p) }
}

/** Where a ray from `o` (inside R) in direction `d` leaves the rectangle. */
export function exitPoint(R: Rect, o: Pt, d: Pt): Pt {
  const ts: number[] = []
  if (d.x > 1e-9) ts.push((R.x1 - o.x) / d.x)
  if (d.x < -1e-9) ts.push((R.x0 - o.x) / d.x)
  if (d.y > 1e-9) ts.push((R.y1 - o.y) / d.y)
  if (d.y < -1e-9) ts.push((R.y0 - o.y) / d.y)
  const t = Math.max(0, Math.min(...ts))
  return snap(R, add(o, mul(d, t)))
}

/** Snap a point that's (nearly) on the edge exactly onto it. */
function snap(R: Rect, p: Pt): Pt {
  return nearestEdge(R, p).pt
}

/** Position of an edge point along the perimeter, clockwise from the top-left corner. */
function perimeterT(R: Rect, p: Pt) {
  const w = R.x1 - R.x0
  const h = R.y1 - R.y0
  const e = 0.75
  if (Math.abs(p.y - R.y0) < e) return p.x - R.x0
  if (Math.abs(p.x - R.x1) < e) return w + (p.y - R.y0)
  if (Math.abs(p.y - R.y1) < e) return w + h + (R.x1 - p.x)
  return 2 * w + h + (R.y1 - p.y)
}

/** Rectangle corners met walking around the edge from `a` to `b`, in walking order. */
function cornersBetween(R: Rect, a: Pt, b: Pt, clockwise: boolean): Pt[] {
  const w = R.x1 - R.x0
  const h = R.y1 - R.y0
  const P = 2 * (w + h)
  const corners = [
    { t: 0, p: { x: R.x0, y: R.y0 } },
    { t: w, p: { x: R.x1, y: R.y0 } },
    { t: w + h, p: { x: R.x1, y: R.y1 } },
    { t: 2 * w + h, p: { x: R.x0, y: R.y1 } },
  ]
  const ta = perimeterT(R, a)
  const tb = perimeterT(R, b)
  const span = clockwise ? (tb - ta + P) % P : (ta - tb + P) % P
  const along = (t: number) => (clockwise ? (t - ta + P) % P : (ta - t + P) % P)
  return corners
    .filter((c) => along(c.t) > 1e-6 && along(c.t) < span - 1e-6)
    .sort((c1, c2) => along(c1.t) - along(c2.t))
    .map((c) => c.p)
}

/**
 * Split the rectangle along a cut that starts and ends on its edge. Returns both pieces.
 * (The cut is the tear path, plus the hinge line to the edge while the tear is unfinished.)
 */
export function splitRect(R: Rect, cut: Pt[]): [Pt[], Pt[]] {
  const start = cut[0]
  const end = cut[cut.length - 1]
  return [
    [...cut, ...cornersBetween(R, end, start, true)],
    [...cut, ...cornersBetween(R, end, start, false)],
  ]
}

export function area(poly: Pt[]) {
  let a = 0
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]
    const q = poly[(i + 1) % poly.length]
    a += p.x * q.y - q.x * p.y
  }
  return Math.abs(a) / 2
}

export function centroid(poly: Pt[]): Pt {
  let x = 0
  let y = 0
  for (const p of poly) {
    x += p.x
    y += p.y
  }
  return { x: x / poly.length, y: y / poly.length }
}

/** Turn unit vector `from` towards `to` by at most `maxRad`. */
export function turnTowards(from: Pt, to: Pt, maxRad: number): Pt {
  const a = Math.atan2(from.y, from.x)
  let delta = Math.atan2(to.y, to.x) - a
  while (delta > Math.PI) delta -= 2 * Math.PI
  while (delta < -Math.PI) delta += 2 * Math.PI
  const t = a + Math.max(-maxRad, Math.min(maxRad, delta))
  return { x: Math.cos(t), y: Math.sin(t) }
}

export const toClipPath = (poly: Pt[]) =>
  `polygon(${poly.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ')})`
