/**
 * Booklet scene settings. Every value can be tried from the URL without a rebuild, e.g.
 *   /?tilt=40&turn=-12#booklet
 */
const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')

const num = (key: string, fallback: number) => {
  const raw = params.get(key)
  const n = raw === null ? NaN : Number(raw)
  return Number.isFinite(n) ? n : fallback
}
const flag = (key: string, fallback: boolean) => {
  const raw = params.get(key)
  return raw === null ? fallback : raw !== '0' && raw !== 'false'
}

export const SCENE = {
  /** Degrees the table leans away from the camera. 0 = looking straight down, as in Figma. */
  tilt: num('tilt', 0),
  /** Extra degrees the booklet is turned on the table (on top of the framing in Figma). */
  turn: num('turn', 0),
  /** Perspective distance in px. Smaller = stronger wide-angle effect. */
  lens: num('lens', 1100),
  /** With a tilt, level the camera to straight-on for the final page (keeps text crisp). */
  level: flag('level', true),
  /** Hinged strips each page is built from for its bend (more = smoother curve, more layers). Try ?strips=10. */
  strips: Math.max(2, Math.min(20, Math.round(num('strips', 5)))),
  /** Number of fake pages riffled past before the target page. */
  fillers: Math.max(0, Math.min(12, Math.round(num('fillers', 3)))),
}

/** Page size in px, at the size it's shown when the camera is zoomed in (keeps text sharp). */
export const PAGE_W = 400
export const PAGE_H = 644 // the cover photo's proportions

/**
 * The covers are slightly bigger than the pages: this many px past them at the outer edge, top and
 * bottom (none at the spine), so a closed cover hides the pages completely. The handbook's corner
 * is rounder than the pages', so below ~5 the pages' corners would poke out past it.
 */
export const OVERHANG = 6
export const COVER_W = PAGE_W + OVERHANG
export const COVER_H = PAGE_H + OVERHANG * 2

/** The handbook's illustrations (mission pages, riffled pages, the tactic page's lipstick), as a
 *  share of their Figma size: 85%, then 85% again (user, 2026-12-12). One value so they all match. */
export const ART_SCALE = 0.85 * 0.85
