import { animate, usePresence } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { drawStamps, type Stamp } from './brush.ts'
import { DRAW, EASE_IN, EASE_OUT, ERASE, asEraser, eraserTip, loadTip, rhythm, scribbleStamps, stampsAt } from '../scribble.ts'

/**
 * Chapter / round start (Figma "Interstitial", 1302:2559): a Commie Red screen with
 * "YOUR TURN" near the top and "ROUND / ONE" huge across the middle, in Black Tape.
 *
 * The screen is painted on with a textured brush, like a marker in Procreate: a brush tip is
 * stamped along one chunky stroke that snakes down the screen in SLICES passes (left → right,
 * then back…), each pass slightly slanted, speeding up towards the bottom (see brush.ts).
 * The text isn't revealed separately: the red AND the text are one layer (the "page"), and the
 * brush strokes are its mask, so the words appear exactly where the marker has been, as it
 * moves down. On the way out it rewinds: the brush lifts the page (red and text together) off
 * along the same path backwards, from the bottom pass up to the top.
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
function drawPage(ctx: CanvasRenderingContext2D, layout: HTMLElement, origin: DOMRect, scale: number) {
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, origin.width, origin.height)
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  const range = document.createRange()
  for (const el of Array.from(layout.querySelectorAll<HTMLElement>('[data-ink]'))) {
    const style = getComputedStyle(el)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const ascent = ctx.measureText('H').fontBoundingBoxAscent
    const text = el.firstChild
    if (!text || text.nodeType !== Node.TEXT_NODE) continue
    const s = text.textContent ?? ''
    const upper = style.textTransform === 'uppercase' // canvas doesn't apply CSS text-transform
    for (let i = 0; i < s.length; i++) {
      if (!s[i].trim()) continue
      range.setStart(text, i)
      range.setEnd(text, i + 1)
      const r = range.getBoundingClientRect()
      ctx.fillText(upper ? s[i].toUpperCase() : s[i], r.left - origin.left, r.top - origin.top + ascent)
    }
  }
}

export function RoundStart({ round = 'One' }: { round?: string }) {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const layoutRef = useRef<HTMLDivElement>(null)
  const [isPresent, safeToRemove] = usePresence()
  const paint = useRef<{
    view: CanvasRenderingContext2D // what's on screen: the page, masked
    mask: CanvasRenderingContext2D // the brush strokes laid down so far
    page: HTMLCanvasElement // red + text, drawn once
    tip: HTMLCanvasElement
    stamps: Stamp[]
    times: Float32Array // hand rhythm, painting on
    backTimes: Float32Array // hand rhythm, rewinding
    scale: number
  } | null>(null)

  /** Redraw the view: the page, kept only where the brush has painted. */
  const composite = () => {
    const p = paint.current!
    const { view, mask, page } = p
    view.setTransform(1, 0, 0, 1, 0, 0)
    view.globalCompositeOperation = 'copy'
    view.drawImage(page, 0, 0)
    view.globalCompositeOperation = 'destination-in'
    view.drawImage(mask.canvas, 0, 0)
    view.globalCompositeOperation = 'source-over'
  }

  // Set up at the panel's real size (capped at 2× pixels: plenty for a brush texture), once the
  // fonts are ready (the page's text is drawn into a canvas).
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const section = sectionRef.current!
    const canvas = canvasRef.current!
    const origin = section.getBoundingClientRect()
    const scale = Math.min(window.devicePixelRatio || 1, 2)
    const pw = Math.round(origin.width * scale)
    const ph = Math.round(origin.height * scale)
    canvas.width = pw
    canvas.height = ph
    let cancelled = false
    Promise.all([loadTip(), document.fonts.ready]).then(([tip]) => {
      if (cancelled) return
      // The text rows (once the fonts are in): the brush presses harder there, so the scribble's
      // slivers never cut through the words.
      const keep = Array.from(layoutRef.current!.querySelectorAll<HTMLElement>('[data-ink]')).map((el): [number, number] => {
        const r = el.getBoundingClientRect()
        return [r.top - origin.top, r.bottom - origin.top]
      })
      const stamps = scribbleStamps(origin.width, origin.height, keep)
      const page = document.createElement('canvas')
      page.width = pw
      page.height = ph
      drawPage(page.getContext('2d')!, layoutRef.current!, origin, scale)
      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = pw
      maskCanvas.height = ph
      const backwards = [...stamps].reverse()
      paint.current = {
        view: canvas.getContext('2d')!,
        mask: maskCanvas.getContext('2d')!,
        page,
        tip,
        stamps,
        times: rhythm(stamps, origin.width),
        backTimes: rhythm(backwards, origin.width),
        scale,
      }
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // Paint on: lay down the next stretch of brush on the mask each frame, then show the page
  // through it.
  useEffect(() => {
    if (!ready) return
    const p = paint.current!
    let done = 0
    const run = animate(0, 1, {
      duration: DRAW,
      ease: EASE_IN,
      onUpdate: (v) => {
        const upTo = stampsAt(p.times, v)
        drawStamps(p.mask, p.tip, p.stamps, done, upTo, p.scale)
        done = upTo
        composite()
      },
    })
    return () => run.stop()
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leave: the painting rewinds. The brush lifts off along the same path BACKWARDS (last pass
  // first, bottom up), fast at first and slowing towards the top, the paint-on in reverse.
  useEffect(() => {
    if (isPresent) return
    const p = paint.current
    if (!p) return void safeToRemove?.()
    p.mask.globalCompositeOperation = 'destination-out'
    // A solid eraser along the same path backwards, so the rewind leaves nothing behind.
    const backwards = asEraser([...p.stamps].reverse())
    const eraser = eraserTip()
    let done = 0
    const run = animate(0, 1, {
      duration: ERASE,
      ease: EASE_OUT,
      onUpdate: (v) => {
        const upTo = stampsAt(p.backTimes, v)
        drawStamps(p.mask, eraser, backwards, done, upTo, p.scale)
        done = upTo
        composite()
      },
      onComplete: () => {
        p.view.setTransform(1, 0, 0, 1, 0, 0)
        p.view.clearRect(0, 0, p.view.canvas.width, p.view.canvas.height) // any last speckle
        safeToRemove?.()
      },
    })
    return () => run.stop()
  }, [isPresent]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      ref={sectionRef}
      aria-label={`Your turn. Round ${round}.`}
      className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
    >
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />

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
    </section>
  )
}
