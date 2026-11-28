import { useRef } from 'react'
import { DRAW, ERASE } from '../scribble.ts'
import { ScribbleLayer, drawInk } from '../ScribbleLayer.tsx'

/**
 * Chapter / round start (Figma "Interstitial", 1302:2559): a Commie Red screen with
 * "YOUR TURN" near the top and "ROUND / ONE" huge across the middle, in Black Tape.
 *
 * Painted on with the house scribble (ScribbleLayer): the red AND the text are one layer (the
 * "page"), and the brush strokes are its mask, so the words appear exactly where the marker has
 * been, as it moves down. On the way out it rewinds, lifting red and text off together.
 * Mount it inside <AnimatePresence> so the exit plays.
 */
const RED = '#d70c3e'
const INK = '#1b1b1b' // Black Tape text
export const ROUND_START = {
  enter: DRAW,
  exit: ERASE,
  hold: 2.6, // s from the first stroke until it leaves (paint + time to read)
}

/**
 * The page: Commie Red with the text drawn on it, glyph by glyph, exactly where the (invisible)
 * HTML text below is laid out, so it matches the Figma layout the HTML was set to.
 */
function drawPage(ctx: CanvasRenderingContext2D, layout: HTMLElement, origin: DOMRect) {
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, origin.width, origin.height)
  drawInk(ctx, layout, origin, INK)
}

export function RoundStart({ round = 'One' }: { round?: string }) {
  const layoutRef = useRef<HTMLDivElement>(null)
  return (
    <section aria-label={`Your turn. Round ${round}.`} className="pointer-events-none absolute inset-0 z-[15]">
      <ScribbleLayer
        paint={(ctx, origin) => drawPage(ctx, layoutRef.current!, origin)}
        // The text rows: the brush presses harder there, so the scribble's slivers never cut
        // through the words.
        keep={() => {
          const top = layoutRef.current!.getBoundingClientRect().top
          return Array.from(layoutRef.current!.querySelectorAll<HTMLElement>('[data-ink]')).map((el): [number, number] => {
            const r = el.getBoundingClientRect()
            return [r.top - top, r.bottom - top]
          })
        }}
      >
        {/* Layout only (invisible): the text set exactly as in Figma, which drawPage copies glyph
            by glyph onto the painted page. */}
        <div ref={layoutRef} aria-hidden className="invisible absolute inset-0">
          {/* YOUR TURN (1302:2583): Wingman 16, tracked 5.28px, cap top at y 110 (as the round
              counter: 86px below the menu's top padding). */}
          <div className="absolute inset-x-0 flex justify-center top-[calc(max(24px,env(safe-area-inset-top))+86px)]">
            <p data-ink className="trim-cap font-display text-[16px] leading-none tracking-[5.28px] whitespace-nowrap uppercase">
              Your turn
            </p>
          </div>

          {/* ROUND / ONE (1302:2576): Dreamboat 64, 447px wide (wider than the screen, so the outer
              letters run off the edges, as designed), centred half a pixel left of centre. ONE is set
              on the same column grid as ROUND (O under R, N under U, E under D), spanning the same
              width: 112.83px between letters, and a negative right margin so it lays out exactly as
              wide as ROUND (449.8px incl. its trailing 24.96px) and centres on the same line.
              Vertically, Figma centres the caps (ROUND's cap top to ONE's baseline) on the screen;
              the line boxes sit 7px higher than that, hence +7px. */}
          <div className="absolute top-[calc(50%+7px)] left-[calc(50%-0.5px)] flex w-[447px] -translate-x-1/2 -translate-y-1/2 flex-col items-center font-dreamboat text-[64px] leading-none uppercase">
            <p data-ink className="tracking-[24.96px] whitespace-nowrap">
              Round
            </p>
            <p data-ink className="mr-[-87.87px] tracking-[112.83px] whitespace-nowrap">
              {round}
            </p>
          </div>
        </div>
      </ScribbleLayer>
    </section>
  )
}
