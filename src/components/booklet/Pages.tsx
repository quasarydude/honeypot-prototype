import type { ReactNode } from 'react'
import paper from '../../assets/booklet/paper.jpg'
import cover from '../../assets/booklet/cover.webp'
import emblem from '../../assets/booklet/cover-emblem.svg'
import { COVER_H, COVER_W, PAGE_H, PAGE_W } from './settings.ts'

/**
 * Page artwork. Pages are flat, straight-on art (the 3D scene adds the perspective):
 * a paper background image with live HTML on top, so text stays sharp and can be redacted.
 */

const RADIUS = 18 // the pages' rounded outer corners

/** A blank sheet. `side` is which side of the spread it sits on, for the rounded outer corners. */
export function Paper({ side, children }: { side: 'left' | 'right'; children?: ReactNode }) {
  const r = side === 'right' ? `0 ${RADIUS}px ${RADIUS}px 0` : `${RADIUS}px 0 0 ${RADIUS}px`
  return (
    <div
      className="relative size-full overflow-hidden"
      style={{
        width: PAGE_W,
        height: PAGE_H,
        borderRadius: r,
        backgroundImage: `url(${paper})`,
        backgroundSize: '100% 100%',
        // Gutter shading: paper darkens slightly into the spine.
        boxShadow:
          side === 'right'
            ? 'inset 18px 0 24px -16px rgba(60,20,20,0.28)'
            : 'inset -18px 0 24px -16px rgba(60,20,20,0.28)',
      }}
    >
      {children}
    </div>
  )
}

/**
 * A strip of paper lying flat along the spine, under every page. The pages on the left and
 * right meet edge to edge at the spine, and their anti-aliased edges let a hairline of the
 * dark table show through between them; this fills that seam with paper instead.
 * Place it at the spine (origin), below the lowest page.
 */
export function SpineGutter({ width = 6 }: { width?: number }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        left: -width / 2,
        top: -PAGE_H / 2,
        width,
        height: PAGE_H,
        // The paper, darkened as the pages are where they curve into the spine.
        backgroundImage: `linear-gradient(rgba(60,20,20,0.16), rgba(60,20,20,0.16)), url(${paper})`,
        backgroundSize: `100% 100%, ${PAGE_W}px ${PAGE_H}px`,
      }}
    />
  )
}

// The fox emblem (Figma "Booklet 1", 1288:1018): 65.34 × 64 on the 275 × 444 cover, dead
// centre. Scaled to the cover's page size here.
const EMBLEM = { w: 65.343 * (COVER_W / 275), h: 64 * (COVER_W / 275) }

// The cover photo (800 × 1289) has a soft edge and a sliver of its own pages around the red. It's
// cropped to the red: 10px off each side, the same scale in height, centred, with the corners
// rounded just inside the photo's own.
const PHOTO_SCALE = COVER_W / (800 - 10 * 2)
const PHOTO = { w: 800 * PHOTO_SCALE, h: 1289 * PHOTO_SCALE }
const COVER_RADIUS = 34

export function CoverFront() {
  return (
    <div
      className="relative overflow-hidden"
      style={{ width: COVER_W, height: COVER_H, borderRadius: `0 ${COVER_RADIUS}px ${COVER_RADIUS}px 0` }}
    >
      <img
        src={cover}
        alt=""
        draggable={false}
        className="absolute max-w-none select-none"
        style={{ left: (COVER_W - PHOTO.w) / 2, top: (COVER_H - PHOTO.h) / 2, width: PHOTO.w, height: PHOTO.h }}
      />
      <img
        src={emblem}
        alt=""
        draggable={false}
        className="absolute max-w-none select-none"
        style={{ left: (COVER_W - EMBLEM.w) / 2, top: (COVER_H - EMBLEM.h) / 2, width: EMBLEM.w, height: EMBLEM.h }}
      />
    </div>
  )
}

/** Inside of the cover: the same red card stock, plain. */
export function CoverInside() {
  return (
    <div
      style={{
        width: COVER_W,
        height: COVER_H,
        borderRadius: `${COVER_RADIUS}px 0 0 ${COVER_RADIUS}px`,
        background:
          'radial-gradient(120% 90% at 70% 40%, #c8213f 0%, #b01a35 60%, #96142c 100%), #b01a35',
        boxShadow: 'inset -14px 0 22px -14px rgba(0,0,0,0.45)',
      }}
    />
  )
}
