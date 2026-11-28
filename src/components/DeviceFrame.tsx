import type { ReactNode } from 'react'

/**
 * On phones the screen fills the viewport edge to edge.
 * On wider screens it sits in a phone-sized column (Figma frame: 402 × 892) so the
 * design reads as an app, not a stretched web page.
 */
export function DeviceFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh w-full items-center justify-center bg-black-tape md:bg-[#0e0e0e] md:p-8">
      <div className="relative h-full w-full overflow-hidden bg-black-tape md:aspect-[402/892] md:h-full md:max-h-[892px] md:w-auto md:rounded-[44px] md:shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.06)]">
        {children}
      </div>
    </div>
  )
}
