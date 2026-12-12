import type { ReactNode } from 'react'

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
