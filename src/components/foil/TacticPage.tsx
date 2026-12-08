import type { ReactNode } from 'react'
import lipstick from '../../assets/foil/lipstick.png'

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
      <p className="trim-cap rounded-[2px] bg-commie-red p-[7px] font-serif text-[18px] leading-none font-semibold text-case-file-beige">
        Your tactic:
      </p>
      <div className="w-full font-serif text-[17px] leading-[1.3] font-semibold text-commie-red">{children}</div>
    </div>
  )
}

// Where the foil pack comes to rest, in page px: the pack's centre is 84px below the screen's
// (FoilPack), seen through the page's framing (Foil's FRAME: 48px up, x1.02, turned 3 degrees).
const MARKER = { x: 207, y: 451, w: 254, h: 339 }

/**
 * The lipstick illustration, printed on the instruction page to mark where the foil pack lands
 * (the pack covers it completely). On both the booklet's and the foil screen's copy of the page,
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
