// SVG player (light build): draws this animation's track mattes, which the canvas player skips.
import lottie from 'lottie-web/build/player/lottie_light'
import { animate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import splashAnimation from '../assets/splash/text.json'
import introBackground from '../assets/intro-background.jpg'
import { drawStamps } from '../components/ask/brush.ts'
import { DRAW, EASE_IN, loadTip, rhythm, scribbleStamps, stampsAt } from '../components/scribble.ts'

/**
 * Splash: the very start of the experience.
 *   1. Solid Black Tape, with the text animation (Honeypot/_assets/
 *      MakeNoSmallThings_Text_Aquamarine.lottie, recoloured Commie Red, 147 × 140, shown at 66%,
 *      1.5s) playing once, centred.
 *   2. A beat.
 *   3. The scribble reveal: the same hand-drawn marker as the round start screen, but here the
 *      brush lifts the splash away, pass by pass down the screen, uncovering the first screen
 *      underneath (`onReveal` mounts it; it holds still until `onDone`). Any corners the
 *      scribble misses fade away at the end, then `onDone`.
 */

const BEAT = 0.5 // s: pause after the animation finishes, before the scribble
const CLEAR = 0.25 // s: the last missed corners fading out
const BLACK_TAPE = '#1b1b1b'

export function Splash({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const animRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [revealing, setRevealing] = useState(false)

  useEffect(() => {
    // Warm the first screen's background and fonts so it's ready the moment it's uncovered
    // (its text is laid out under the marker bars once, in the right font, and never shifts).
    new Image().src = introBackground
    for (const font of ['20px "TAY Wingman"', '600 22px Prelom', '500 22px Prelom', '700 22px Prelom']) {
      document.fonts.load(font).catch(() => undefined)
    }

    const scale = Math.min(window.devicePixelRatio || 1, 2)
    const anim = lottie.loadAnimation({
      container: animRef.current!,
      renderer: 'svg',
      loop: false,
      autoplay: true,
      animationData: splashAnimation,
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
    })

    let stopped = false
    let run: ReturnType<typeof animate> | undefined
    let timer: ReturnType<typeof setTimeout> | undefined

    /** A copy of the animation's last frame as an image (the SVG is self-contained). */
    const snapshot = async () => {
      const svg = animRef.current?.querySelector('svg')
      if (!svg) return null
      const r = svg.getBoundingClientRect()
      const copy = svg.cloneNode(true) as SVGSVGElement
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
      // At full pixel size, so it stays sharp on retina screens.
      copy.setAttribute('width', String(r.width * scale))
      copy.setAttribute('height', String(r.height * scale))
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
      const img = new Image()
      img.src = url
      try {
        await img.decode()
        return { img, rect: r }
      } finally {
        URL.revokeObjectURL(url)
      }
    }

    const reveal = (frame: Awaited<ReturnType<typeof snapshot>>, tip: HTMLCanvasElement) => {
      const section = sectionRef.current
      const view = canvasRef.current
      if (!section || !view || stopped) return

      // Freeze the splash (Black Tape + the animation's last frame) into one canvas, all in one
      // go: nothing is awaited between clearing the canvas and drawing the frame, so the canvas
      // never shows plain black over the live animation (that read as a flash).
      const origin = section.getBoundingClientRect()
      view.width = Math.round(origin.width * scale)
      view.height = Math.round(origin.height * scale)
      const ctx = view.getContext('2d')!
      ctx.fillStyle = BLACK_TAPE
      ctx.fillRect(0, 0, view.width, view.height)
      if (frame) {
        const r = frame.rect
        ctx.drawImage(frame.img, (r.left - origin.left) * scale, (r.top - origin.top) * scale, r.width * scale, r.height * scale)
      }
      setRevealing(true) // swap the live animation for the frozen copy
      onReveal() // mount the first screen underneath

      // Lift it off with the scribble: every stamp of the brush clears the splash beneath it.
      const stamps = scribbleStamps(origin.width, origin.height)
      const times = rhythm(stamps, origin.width)
      ctx.globalCompositeOperation = 'destination-out'
      let done = 0
      run = animate(0, 1, {
        duration: DRAW,
        ease: EASE_IN,
        onUpdate: (v) => {
          const upTo = stampsAt(times, v)
          drawStamps(ctx, tip, stamps, done, upTo, scale)
          done = upTo
        },
        onComplete: () => {
          // Fade away whatever corners the hand missed, then hand over.
          run = animate(view, { opacity: 0 }, { duration: CLEAR, ease: 'easeOut', onComplete: () => onDone() })
        },
      })
    }

    anim.addEventListener('complete', () => {
      // Get the frozen frame and the brush ready during the beat, then reveal on time.
      const ready = Promise.all([snapshot(), loadTip()])
      timer = setTimeout(async () => {
        const [frame, tip] = await ready
        reveal(frame, tip)
      }, BEAT * 1000)
    })

    return () => {
      stopped = true
      clearTimeout(timer)
      run?.stop()
      anim.destroy()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      ref={sectionRef}
      aria-label="Honeypot"
      className="absolute inset-0 z-50"
      style={{ background: revealing ? 'transparent' : BLACK_TAPE }}
    >
      {/* The animation, centred at 66% of its own size (147 × 140 → 97 × 92.4). */}
      <div
        ref={animRef}
        aria-hidden
        className="absolute top-1/2 left-1/2 h-[92.4px] w-[97px] -translate-x-1/2 -translate-y-1/2"
        style={{ visibility: revealing ? 'hidden' : 'visible' }}
      />
      {/* The frozen splash, lifted away by the scribble. */}
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
    </section>
  )
}
