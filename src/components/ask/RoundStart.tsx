import { useRef } from 'react'
import roundOne from '../../assets/ask/round-one.svg'
import { DRAW, ERASE } from '../scribble.ts'
import { ScribbleLayer, drawInk } from '../ScribbleLayer.tsx'

/**
 * Chapter / round start (Figma "Interstitial", 1302:2559): a Commie Red screen with
 * "YOUR TURN" near the top and "ROUND / ONE" huge across the middle, in Black Tape. ROUND / ONE
 * is the designed lettering (Honeypot/_assets/roundone.svg, 402 × 110), edge to edge.
 * Later rounds keep its ROUND row and set the number in TAY Lennon (the lettering's own
 * letterforms), at the same cap height and baseline, spread edge to edge as ONE is.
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
// Decoded ahead, so the painted page never waits on it.
const roundOneImage = new Image()
roundOneImage.src = roundOne

// In the lettering's 402 × 110 box: the ROUND row ends above y 47; the number's caps run y 64–109.
const ART = { w: 402, h: 110, roundRow: 47, cap: 45, baseline: 109 }

async function drawPage(ctx: CanvasRenderingContext2D, layout: HTMLElement, origin: DOMRect, round: string) {
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, origin.width, origin.height)
  drawInk(ctx, layout, origin, INK)
  // ROUND / ONE: the lettering, where its (invisible) slot is laid out.
  const slot = layout.querySelector<HTMLElement>('[data-art]')
  if (slot) {
    await roundOneImage.decode().catch(() => undefined)
    const r = slot.getBoundingClientRect()
    const x = r.left - origin.left
    const y = r.top - origin.top
    const k = r.width / ART.w
    if (round.toLowerCase() === 'one') {
      ctx.drawImage(roundOneImage, x, y, r.width, r.height)
    } else {
      // ROUND (the lettering's top row), then the number set in TAY Lennon.
      const sy = (roundOneImage.naturalHeight / ART.h) * ART.roundRow
      ctx.drawImage(roundOneImage, 0, 0, roundOneImage.naturalWidth, sy, x, y, r.width, ART.roundRow * k)
      await document.fonts.load('100px "TAY Lennon"')
      ctx.font = '100px "TAY Lennon"'
      const size = (100 * ART.cap) / ctx.measureText('O').actualBoundingBoxAscent
      ctx.font = `${size * k}px "TAY Lennon"`
      ctx.fillStyle = INK
      // Spread edge to edge: first letter flush left, last flush right, the rest evenly between.
      const letters = round.toUpperCase().split('')
      const widths = letters.map((l) => ctx.measureText(l).width)
      const gap = letters.length > 1 ? (r.width - widths.reduce((a, b) => a + b, 0)) / (letters.length - 1) : 0
      let at = letters.length > 1 ? x : x + (r.width - widths[0]) / 2
      letters.forEach((l, i) => {
        ctx.fillText(l, at, y + ART.baseline * k)
        at += widths[i] + gap
      })
    }
  }
}

export function RoundStart({ round = 'One', eyebrow = 'Your turn' }: { round?: string; eyebrow?: string }) {
  const layoutRef = useRef<HTMLDivElement>(null)
  return (
    <section aria-label={`${eyebrow}. Round ${round}.`} className="pointer-events-none absolute inset-0 z-[15]">
      <ScribbleLayer
        paint={(ctx, origin) => drawPage(ctx, layoutRef.current!, origin, round)}
        // The text rows: the brush presses harder there, so the scribble's slivers never cut
        // through the words.
        keep={() => {
          const top = layoutRef.current!.getBoundingClientRect().top
          return Array.from(layoutRef.current!.querySelectorAll<HTMLElement>('[data-ink], [data-art]')).map((el): [number, number] => {
            const r = el.getBoundingClientRect()
            return [r.top - top, r.bottom - top]
          })
        }}
      >
        {/* Layout only (invisible): the text set exactly as in Figma, which drawPage copies glyph
            by glyph onto the painted page. */}
        <div ref={layoutRef} aria-hidden className="invisible absolute inset-0">
          {/* The eyebrow, "YOUR TURN" in Figma (1302:2583); per round here ("Question time",
              "Answer time"): Wingman 16, tracked 5.28px, cap top at y 110 (86px
              below the menu's top padding). */}
          <div className="absolute inset-x-0 flex justify-center top-[calc(max(24px,env(safe-area-inset-top))+86px)]">
            <p data-ink className="trim-cap font-display text-[16px] leading-none tracking-[5.28px] whitespace-nowrap uppercase">
              {eyebrow}
            </p>
          </div>

          {/* ROUND / ONE: the lettering (402 × 110 at Figma width), centred on the screen and a
              touch wider than it, so the outer letters hang just off both edges. */}
          <div data-art className="absolute inset-x-[-5px] top-1/2 aspect-[402/110] -translate-y-1/2" />
        </div>
      </ScribbleLayer>
    </section>
  )
}
