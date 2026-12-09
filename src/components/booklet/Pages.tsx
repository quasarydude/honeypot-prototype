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

/**
 * A believable fake page: section header, body lines, the odd redaction and stamp.
 * Deterministic per seed. Only seen for a fraction of a second during the riffle,
 * so it stays deliberately light on DOM.
 */
export function FillerPage({ seed, side }: { seed: number; side: 'left' | 'right' }) {
  const rnd = mulberry32(seed * 7919 + 13)
  const lines = Array.from({ length: 11 + Math.floor(rnd() * 5) }, () => 0.45 + rnd() * 0.55)
  const redactAt = new Set([Math.floor(rnd() * lines.length), Math.floor(rnd() * lines.length)])
  const stamp = rnd() > 0.55
  const pageNo = seed + 2
  return (
    <Paper side={side}>
      <div className="absolute inset-x-[44px] top-[54px] bottom-[60px] flex flex-col">
        <p className="font-display text-[11px] tracking-[0.18em] text-commie-red/80 uppercase">
          Section {String(Math.ceil(pageNo / 2)).padStart(2, '0')}
        </p>
        <div className="mt-3 mb-6 h-[10px] w-3/4 rounded-full bg-[#3a2626]/35" />
        <div className="flex flex-col gap-[11px]">
          {lines.map((w, i) => (
            <div
              key={i}
              className={`h-[6px] rounded-full ${redactAt.has(i) ? 'h-[11px] -my-[2px] bg-[#1b1b1b]/85' : 'bg-[#3a2626]/22'}`}
              style={{ width: `${w * 100}%`, rotate: redactAt.has(i) ? `${(rnd() - 0.5) * 2}deg` : undefined }}
            />
          ))}
        </div>
      </div>
      {stamp && (
        <div
          className="absolute right-[48px] bottom-[96px] flex size-[92px] items-center justify-center rounded-full border-[3px] border-commie-red/55 font-display text-[11px] tracking-[0.14em] text-commie-red/60 uppercase"
          style={{ rotate: `${-18 + rnd() * 30}deg` }}
        >
          Classified
        </div>
      )}
      <p
        className={`absolute bottom-[26px] font-display text-[10px] text-[#3a2626]/50 ${side === 'right' ? 'right-[30px]' : 'left-[30px]'}`}
      >
        {pageNo}
      </p>
    </Paper>
  )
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
