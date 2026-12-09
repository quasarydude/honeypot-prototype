import { useEffect, useState } from 'react'
import martini from '../assets/ask/waiting-martini.webp'

/**
 * A backdrop of the red martini (the waiting card's), tiled on Black Tape and drifting slowly
 * from the bottom right to the top left, on a loop.
 *
 * Each glass is 150px tall. They're laid out in a half-drop grid (alternate columns dropped by
 * half a row), and the whole grid is turned 25° (anticlockwise), so the glasses lean at 25° and
 * the rows run diagonally. The grid scrolls "up" in its own turned frame, which on screen is up
 * and to the left; it moves exactly one tile per loop, so the loop is seamless.
 */
const GLASS_H = 150
const TILE = { w: 310, h: 290 } // two glasses: one per column, the second dropped half a row
const SPEED = 12 // px per second
const TURN = -25

function useTile() {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let revoked = false
    let out: string | null = null
    const img = new Image()
    img.src = martini
    img.decode().then(() => {
      if (revoked) return
      const scale = 2 // crisp on high-density screens
      const c = document.createElement('canvas')
      c.width = TILE.w * scale
      c.height = TILE.h * scale
      const ctx = c.getContext('2d')!
      ctx.scale(scale, scale)
      const h = GLASS_H
      const w = (img.naturalWidth / img.naturalHeight) * h
      const draw = (cx: number, cy: number) => ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h)
      draw(TILE.w / 4, TILE.h / 2)
      // The dropped column: drawn at the top and bottom edges so it wraps across tiles.
      draw((TILE.w * 3) / 4, 0)
      draw((TILE.w * 3) / 4, TILE.h)
      c.toBlob((b) => {
        if (!b || revoked) return
        out = URL.createObjectURL(b)
        setUrl(out)
      })
    })
    return () => {
      revoked = true
      if (out) URL.revokeObjectURL(out)
    }
  }, [])
  return url
}

export function MartiniPattern() {
  const tile = useTile()
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-black-tape">
      {/* Square, big enough to cover the screen at any turn. Turned 25°; inside it, the tiled
          layer (a tile taller, so there's always pattern below) slides up one tile per loop. A
          transform, so the phone's compositor moves it without repainting. */}
      <div
        className="absolute top-1/2 left-1/2 size-[160vmax] overflow-hidden"
        style={{ translate: '-50% -50%', rotate: `${TURN}deg` }}
      >
        <div
          className="martini-drift absolute inset-x-0 top-0"
          style={{
            height: `calc(100% + ${TILE.h}px)`,
            backgroundImage: tile ? `url(${tile})` : undefined,
            backgroundSize: `${TILE.w}px ${TILE.h}px`,
            animationDuration: `${TILE.h / SPEED}s`,
            ['--martini-tile' as string]: `${TILE.h}px`,
            opacity: tile ? 1 : 0,
            transition: 'opacity 0.6s',
            willChange: 'transform',
          }}
        />
      </div>
      {/* Scrim: Black Tape at 66%, so the pattern sits back behind the book. */}
      <div className="absolute inset-0 bg-black-tape/66" />
    </div>
  )
}
