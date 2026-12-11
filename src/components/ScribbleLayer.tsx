import { animate, usePresence } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { drawStamps, type Stamp } from './ask/brush.ts'
import { DRAW, EASE_IN, EASE_OUT, ERASE, REWIND, TURN, asEraser, eraserTip, loadTip, rhythm, scribbleStamps, stampsAt } from './scribble.ts'

/**
 * Copy text onto a canvas glyph by glyph, exactly where the HTML elements marked `data-ink`
 * under `root` are laid out (tracking, wrapping and all), in their own colour unless `color`
 * is given. So a painted layer can carry real, Figma-set type that the brush reveals.
 */
export function drawInk(ctx: CanvasRenderingContext2D, root: HTMLElement, origin: DOMRect, color?: string) {
  ctx.textBaseline = 'alphabetic'
  const range = document.createRange()
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('[data-ink]'))) {
    const style = getComputedStyle(el)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.fillStyle = color ?? style.color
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

/**
 * A full-screen layer painted on with the house scribble: a textured brush snakes down the
 * screen, pass by pass, and the layer's "page" (whatever `paint` draws: a colour, text, a glow)
 * shows exactly where the marker has been. On the way out it rewinds: a solid eraser lifts the
 * page off along the same path backwards, bottom up.
 *
 * Mount it inside <AnimatePresence> (directly or nested) so the rewind plays before it goes.
 * `children` are laid out over the canvas (e.g. invisible text that `paint` copies, or nothing).
 */
export function ScribbleLayer({
  paint: paintPage,
  keep,
  onPainted,
  onReach,
  draw = DRAW,
  className = '',
  children,
}: {
  /**
   * Draw the page in CSS px (the context is already scaled). Called once, after fonts load; it
   * may be async (e.g. to decode an image first).
   */
  paint: (ctx: CanvasRenderingContext2D, origin: DOMRect) => void | Promise<void>
  /** Called once the brush has finished painting the page on. */
  onPainted?: () => void
  /**
   * Called as the brush moves down: how far down (layer px) the brush's centre line has got.
   * Anything above it has been crossed by a full pass, so it's painted edge to edge.
   */
  onReach?: (y: number) => void
  /** Seconds to paint it on (default: the house DRAW). */
  draw?: number
  /** Rows (top, bottom in layer px) the brush must cover solidly, e.g. where text sits. */
  keep?: () => [number, number][]
  className?: string
  children?: ReactNode
}) {
  const sectionRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isPresent, safeToRemove] = usePresence()
  const paint = useRef<{
    view: CanvasRenderingContext2D // what's on screen: the page, masked
    mask: CanvasRenderingContext2D // the brush strokes laid down so far
    page: HTMLCanvasElement // drawn once
    tip: HTMLCanvasElement
    stamps: Stamp[]
    times: Float32Array // hand rhythm, painting on
    backTimes: Float32Array // hand rhythm, rewinding
    scale: number
  } | null>(null)

  /** Redraw the view: the page, kept only where the brush has painted. */
  const composite = () => {
    const { view, mask, page } = paint.current!
    view.setTransform(1, 0, 0, 1, 0, 0)
    view.globalCompositeOperation = 'copy'
    view.drawImage(page, 0, 0)
    view.globalCompositeOperation = 'destination-in'
    view.drawImage(mask.canvas, 0, 0)
    view.globalCompositeOperation = 'source-over'
  }

  // Set up at the layer's real size (capped at 2× pixels: plenty for a brush texture), once the
  // fonts are ready (the page may draw text).
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    const canvas = canvasRef.current!
    const origin = sectionRef.current!.getBoundingClientRect()
    const scale = Math.min(window.devicePixelRatio || 1, 2)
    const pw = Math.round(origin.width * scale)
    const ph = Math.round(origin.height * scale)
    canvas.width = pw
    canvas.height = ph
    let cancelled = false
    Promise.all([loadTip(), document.fonts.ready]).then(async ([tip]) => {
      if (cancelled) return
      const stamps = scribbleStamps(origin.width, origin.height, keep?.())
      const page = document.createElement('canvas')
      page.width = pw
      page.height = ph
      const pageCtx = page.getContext('2d')!
      pageCtx.setTransform(scale, 0, 0, scale, 0, 0)
      await paintPage(pageCtx, origin)
      if (cancelled) return
      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = pw
      maskCanvas.height = ph
      paint.current = {
        view: canvas.getContext('2d')!,
        mask: maskCanvas.getContext('2d')!,
        page,
        tip,
        stamps,
        times: rhythm(stamps, origin.width),
        backTimes: rhythm([...stamps].reverse(), origin.width),
        scale,
      }
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Paint on: lay down the next stretch of brush on the mask each frame, then show the page
  // through it.
  useEffect(() => {
    if (!ready || !isPresent) return
    const p = paint.current!
    let done = 0
    let reach = 0
    // The passes are tilted (TURN), so a pass's far end is this much higher than its low end:
    // only rows above the lowest point by this much have been crossed edge to edge.
    const tilt = paint.current!.view.canvas.width / p.scale * Math.abs(Math.tan((TURN * Math.PI) / 180))
    const run = animate(0, 1, {
      duration: draw,
      ease: EASE_IN,
      onUpdate: (v) => {
        const upTo = stampsAt(p.times, v)
        drawStamps(p.mask, p.tip, p.stamps, done, upTo, p.scale)
        if (onReach) {
          for (let i = done; i < upTo; i++) reach = Math.max(reach, p.stamps[i].y)
          onReach(reach - tilt)
        }
        done = upTo
        composite()
      },
      onComplete: () => {
        onReach?.(Infinity)
        onPainted?.()
      },
    })
    return () => run.stop()
  }, [ready]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leave: the painting rewinds along the same path BACKWARDS (last pass first, bottom up), fast
  // at first and slowing towards the top: the textured tip leads (so the edge keeps its grain)
  // and a solid eraser follows a little behind, so nothing is left behind (see REWIND).
  useEffect(() => {
    if (isPresent) return
    const p = paint.current
    if (!p) return void safeToRemove?.()
    p.mask.globalCompositeOperation = 'destination-out'
    const reversed = [...p.stamps].reverse()
    const edge = asEraser(reversed, REWIND.edge)
    const clean = asEraser(reversed, REWIND.clean)
    const solid = eraserTip()
    let done = 0
    let cleaned = 0
    const run = animate(0, 1, {
      duration: ERASE,
      ease: EASE_OUT,
      onUpdate: (v) => {
        const upTo = stampsAt(p.backTimes, v)
        drawStamps(p.mask, p.tip, edge, done, upTo, p.scale)
        done = upTo
        const behind = v >= 1 ? upTo : Math.max(0, upTo - REWIND.lag)
        if (behind > cleaned) {
          drawStamps(p.mask, solid, clean, cleaned, behind, p.scale)
          cleaned = behind
        }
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
    <div ref={sectionRef} className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      {children}
    </div>
  )
}
