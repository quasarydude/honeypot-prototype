import type { ReactNode } from 'react'
import lipstick from '../../assets/foil/lipstick.png'
import { ART_SCALE, PAGE_H, PAGE_W } from '../booklet/settings.ts'

/** The instruction shown under "Your tactic:" until the wrapper is opened. */
export const TACTIC_INSTRUCTION = 'Delicately swipe down to unwrap your tactic for this mission.'

/**
 * "Your tactic:" page layout (Figma 1135:10037): red label, then the line beneath it.
 * Shared by the booklet (the page revealed when Accept mission turns the last page) and the
 * foil screen, so the handover between the two screens is pixel-identical.
 */
export function TacticHeading({ children }: { children: ReactNode }) {
  return (
    <div className="absolute top-[76px] left-[58px] flex w-[300px] flex-col items-start gap-[12px]">
      <p className="hc-black trim-cap rounded-[2px] bg-commie-red p-[7px] font-serif text-[18px] leading-none font-semibold text-case-file-beige">
        Your tactic:
      </p>
      <div className="w-full font-serif text-[17px] leading-[1.3] font-semibold text-commie-red">{children}</div>
    </div>
  )
}

// The illustration's centre and size, in page px: across the middle of the page, and halfway
// between the instruction's last baseline (y 154) and the foot of the page. (The drawing is centred
// in its image.) The foil pack rests a little lower, but still covers all of it.
const TEXT_BOTTOM = 154
// Drawn at 85% of 85%, as the handbook's mission art (user, 2026-12-12), about the same centre.
const MARKER = { x: PAGE_W / 2, y: (TEXT_BOTTOM + PAGE_H) / 2, w: 254 * ART_SCALE, h: 339 * ART_SCALE }

/**
 * The lipstick illustration, printed on the instruction page where the foil pack lands (the
 * pack covers it completely). On both the booklet's and the foil screen's copy of the page,
 * so the handover stays pixel-identical; decoded in sync so it can't blink as the screens swap.
 */
export function PackMarker() {
  return (
    <img
      src={lipstick}
      alt=""
      draggable={false}
      decoding="sync"
      className="pointer-events-none absolute max-w-none select-none"
      style={{ left: MARKER.x - MARKER.w / 2, top: MARKER.y - MARKER.h / 2, width: MARKER.w, height: MARKER.h }}
    />
  )
}
