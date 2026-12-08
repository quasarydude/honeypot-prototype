import { useLayoutEffect, useRef } from 'react'

/**
 * Still film grain, laid over a smooth photo. Drawn at the screen's own pixels and never scaled:
 * grain baked into a photo shows a woven, gauze-like grid (moiré) as soon as the photo is resized.
 *
 * Matched to the grain in intro_background_noise.png: one-colour specks, half a CSS px across,
 * lighter ones in white and darker ones in black. The photo under it (intro-background.jpg) has
 * the average brightness these strengths add taken off, so change them together.
 */
const LIGHT = 0.05
const DARK = 0.28
const TILE = 512 // device px: repeats far enough apart not to be seen

let tile: { canvas: HTMLCanvasElement; dpr: number } | null = null

function grainTile(dpr: number) {
  if (tile?.dpr === dpr) return tile.canvas
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = TILE
  const ctx = canvas.getContext('2d')!
  const size = TILE * TILE
  const noise = new Float32Array(size)
  for (let i = 0; i < size; i++) noise[i] = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())
  // Above 2× a speck is wider than one pixel (1.5 at 3×): soften each into its neighbours (wrapping,
  // so the tile has no seam), keeping the same strength.
  const k = Math.max(0, Math.min(1, (dpr - 2) * 0.3))
  const norm = 1 + 2 * k * k
  const image = ctx.createImageData(TILE, TILE)
  const at = (x: number, y: number) => noise[((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)]
  const row = (x: number, y: number) => at(x, y) + (k && k * (at(x - 1, y) + at(x + 1, y)))
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const n = (row(x, y) + (k && k * (row(x, y - 1) + row(x, y + 1)))) / norm
      const p = (y * TILE + x) * 4
      image.data.fill(n > 0 ? 255 : 0, p, p + 3)
      image.data[p + 3] = Math.abs(n) * (n > 0 ? LIGHT : DARK) * 255 + Math.random() // dithered
    }
  }
  ctx.putImageData(image, 0, 0)
  tile = { canvas, dpr }
  return canvas
}

export function Grain() {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current!
    const box = canvas.parentElement!
    const draw = () => {
      const dpr = window.devicePixelRatio || 1
      const w = Math.ceil(box.clientWidth * dpr)
      const h = Math.ceil(box.clientHeight * dpr)
      if (!w || !h || (canvas.width === w && canvas.height === h)) return
      canvas.width = w
      canvas.height = h
      // Sized from its own pixels, so one canvas pixel is exactly one screen pixel.
      canvas.style.width = `${w / dpr}px`
      canvas.style.height = `${h / dpr}px`
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = ctx.createPattern(grainTile(dpr), 'repeat')!
      ctx.fillRect(0, 0, w, h)
    }
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute top-0 left-0 max-w-none" />
}
