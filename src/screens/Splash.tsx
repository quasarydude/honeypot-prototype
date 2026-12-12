import { animate } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import lottie from 'lottie-web/build/player/lottie_light'
import flag from '../assets/splash/flag.webm'
import splashAnimation from '../assets/splash/text.json'
import introBackground from '../assets/intro-background.jpg'
import { drawStamps } from '../components/ask/brush.ts'
import { DRAW, EASE_IN, loadTip, rhythm, scribbleStamps, stampsAt } from '../components/scribble.ts'

/**
 * Splash: the very start of the experience.
 *   1. Solid Black Tape, with the MNST flag (Honeypot/_assets/MNST_flag.webm: 1920², 8.3s, the
 *      red flag waving on near-black) playing once, in its own colours (no tint), centred. Its
 *      near-black ground is blended away ("lighten"), so the flag sits straight on Black Tape.
 *      Alongside it, small in the bottom-right corner (32px in), the MAKE NO SMALL THINGS text
 *      animation (Lottie, Commie Red) plays once, from 0.5s in, and holds its last frame.
 *   2. After 3s, the scribble reveal: the same hand-drawn marker as the round start screen, but
 *      here the brush lifts the splash away (the flag still waving under it), pass by pass down
 *      the screen, uncovering the first screen
 *      underneath (`onReveal` mounts it; it holds still until `onDone`). Any corners the
 *      scribble misses fade away at the end, then `onDone`.
 */

const CLEAR = 0.25 // s: the last missed corners fading out
const BLACK_TAPE = '#1b1b1b'
const SIZE = 300 // px: the video's square on screen (the flag itself waves across ~half of it)
// The flag's waving area (union over the whole clip) sits a touch low in the frame, so the
// video is nudged to put that area's centre on the screen's centre (frame px of 1920).
const OFFSET = { x: (966 - 960) / 1920, y: (1014 - 960) / 1920 }
const TEXT = { w: 97 * 0.75, h: 92.4 * 0.75, margin: 32 } // the text animation, small in the corner (≈49% of its 147 × 140)
const TEXT_DELAY = 0.5 // s after the flag starts before the text animation starts
const MOUNT_AHEAD = 0.6 // s before the scribble that the first screen mounts underneath
const SHOW = 3 // s: how long the splash shows before the scribble starts
// ® after THINGS (the text's last line), in Commie Red, shown once the text animation has
// finished. THINGS' baseline sits 69px down the text's box and its S ends at the box's right
// edge, so the mark sits on that baseline, just right of the S (in the corner's margin). It
// slides up into place from behind a rectangle mask whose bottom is the baseline, as the
// letters do (their slide: one mark-height, 0.5s, cubic-bezier(0, 0, 0, 1)).
const REG = { size: 6.5, baseline: 69, gap: 1.5, slide: 0.5, ease: 'cubic-bezier(0, 0, 0, 1)' }
const COMMIE_RED = '#d70c3e'

/** Draw ® into a small canvas: a thin ring with a bold R, filling the canvas (`size` px square). */
function drawRegistered(canvas: HTMLCanvasElement, size: number, scale: number) {
  const px = Math.round(size * scale)
  canvas.width = px
  canvas.height = px
  const ctx = canvas.getContext('2d')!
  const line = px * 0.09
  ctx.strokeStyle = COMMIE_RED
  ctx.fillStyle = COMMIE_RED
  ctx.lineWidth = line
  ctx.beginPath()
  ctx.arc(px / 2, px / 2, px / 2 - line / 2, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = `700 ${px * 0.62}px Arial, sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  // Centre the R's ink (not its advance width or em box) in the ring: its leg and side
  // bearings would otherwise push it off to one side.
  const m = ctx.measureText('R')
  const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight
  const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  const x = (px - inkW) / 2 + m.actualBoundingBoxLeft
  const y = (px - inkH) / 2 + m.actualBoundingBoxAscent
  ctx.fillText('R', x, y)
}

/** The text animation's current frame as an image (its SVG, serialised), with where it sits. */
async function snapshot(el: HTMLElement, scale: number) {
  const svg = el.querySelector('svg')
  if (!svg) return null
  const rect = el.getBoundingClientRect()
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(rect.width * scale))
  copy.setAttribute('height', String(rect.height * scale))
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return { img, rect }
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function Splash({ onReveal, onDone }: { onReveal: () => void; onDone: () => void }) {
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const flagRef = useRef<HTMLCanvasElement>(null)
  const regRef = useRef<HTMLCanvasElement>(null)
  const [registered, setRegistered] = useState(false) // ® shown (the text animation has finished)
  const [revealing, setRevealing] = useState(false)
  // The splash's ground: Black Tape, unless the browser decodes the flag video's own near-black
  // lighter than that (iOS does), in which case it takes the video's, so the video's square
  // can't show. Read off the first frames drawn (see drawFlag).
  const [ground, setGround] = useState(BLACK_TAPE)
  const groundRef = useRef(BLACK_TAPE)

  useEffect(() => {
    // Warm the first screen's background and fonts so it's ready the moment it's uncovered
    // (its text is laid out under the marker bars once, in the right font, and never shifts).
    new Image().src = introBackground
    for (const font of ['20px "TAY Wingman"', '600 22px Prelom', '500 22px Prelom', '700 22px Prelom']) {
      document.fonts.load(font).catch(() => undefined)
    }

    const video = videoRef.current!
    const anim = lottie.loadAnimation({
      container: textRef.current!,
      renderer: 'svg',
      loop: false,
      autoplay: false, // starts TEXT_DELAY after the flag
      animationData: splashAnimation,
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet' },
    })
    const scale = Math.min(window.devicePixelRatio || 1, 2)
    drawRegistered(regRef.current!, REG.size, scale)
    anim.addEventListener('complete', () => setRegistered(true))
    let stopped = false
    let finished = false
    let run: ReturnType<typeof animate> | undefined
    let frame = 0

    // The flag is drawn into its own canvas every frame from the very start (Black Tape, then
    // the video's frame with "lighten", which drops its near-black ground), rather than shown as
    // the <video> itself: swapping the video for a canvas copy as the mask started made the
    // flag visibly jump (video and canvas don't render colour and frames identically).
    const flagView = flagRef.current!
    const v = video.getBoundingClientRect()
    const box = sectionRef.current!.getBoundingClientRect()
    const flagAt = { x: v.left - box.left, y: v.top - box.top }
    const fw = Math.round(v.width * scale)
    const fh = Math.round(v.height * scale)
    flagView.width = fw
    flagView.height = fh
    Object.assign(flagView.style, { left: `${flagAt.x}px`, top: `${flagAt.y}px`, width: `${v.width}px`, height: `${v.height}px` })
    const fctx = flagView.getContext('2d')!
    const mask = document.createElement('canvas') // the scribble's strokes so far, over the flag's square
    mask.width = fw
    mask.height = fh
    const maskCtx = mask.getContext('2d')!
    let masked = false
    let sampled = 0 // frames of video drawn so far, while the ground is still being read
    const drawFlag = () => {
      fctx.globalCompositeOperation = 'copy'
      fctx.fillStyle = groundRef.current
      fctx.fillRect(0, 0, fw, fh)
      if (video.readyState >= 2) {
        fctx.globalCompositeOperation = 'lighten'
        fctx.drawImage(video, 0, 0, fw, fh)
        // Over the first few frames (before the scribble), read the frame's corner: the video's
        // ground as this browser decodes it (lightened onto the fill, so never darker than Black
        // Tape). If it's lighter, that becomes the ground everywhere on the splash.
        if (!masked && sampled < 6) {
          sampled++
          try {
            const d = fctx.getImageData(2, 2, 8, 8).data
            let r = 0, g = 0, b = 0
            for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2] }
            const n = d.length / 4
            const hex = '#' + [r, g, b].map((c) => Math.round(c / n).toString(16).padStart(2, '0')).join('')
            if (hex !== groundRef.current && Math.max(r, g, b) / n < 64) { // still near-black: a sane read
              groundRef.current = hex
              setGround(hex)
            }
          } catch {
            sampled = 6 // can't read the canvas: keep Black Tape
          }
        }
      }
      if (masked) {
        fctx.globalCompositeOperation = 'destination-out'
        fctx.drawImage(mask, 0, 0)
      }
      fctx.globalCompositeOperation = 'source-over'
    }
    const loop = () => {
      if (stopped) return
      drawFlag()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    const reveal = (tip: HTMLCanvasElement, text: Awaited<ReturnType<typeof snapshot>>) => {
      const section = sectionRef.current
      const view = canvasRef.current
      if (!section || !view || stopped) return

      // The still splash (Black Tape + the text) goes into a canvas, drawn ONCE; each brush
      // stamp just erases it. The flag is already a canvas of its own (drawn from the start, so
      // nothing is swapped as the mask starts); the strokes are cut out of it from a mask.
      const origin = section.getBoundingClientRect()
      const W = Math.round(origin.width * scale)
      const H = Math.round(origin.height * scale)
      view.width = W
      view.height = H
      const ctx = view.getContext('2d')!
      ctx.fillStyle = groundRef.current
      ctx.fillRect(0, 0, W, H)
      if (text) {
        const r = text.rect
        ctx.drawImage(text.img, (r.left - origin.left) * scale, (r.top - origin.top) * scale, r.width * scale, r.height * scale)
        // The ® (the text has finished by now, so it's showing).
        const reg = regRef.current!
        const g = reg.getBoundingClientRect()
        ctx.drawImage(reg, (g.left - origin.left) * scale, (g.top - origin.top) * scale, g.width * scale, g.height * scale)
      }
      ctx.globalCompositeOperation = 'destination-out'

      setRevealing(true) // the still canvas takes over from the live text; the flag is already canvas

      // Lift it off with the scribble: every stamp of the brush clears the splash beneath it.
      const stamps = scribbleStamps(origin.width, origin.height)
      const times = rhythm(stamps, origin.width)
      // The same stamps, shifted into the flag square's own pixels.
      const local = stamps.map((st) => ({ ...st, x: st.x - flagAt.x, y: st.y - flagAt.y }))
      let done = 0
      run = animate(0, 1, {
        duration: DRAW,
        ease: EASE_IN,
        onUpdate: (p) => {
          const upTo = stampsAt(times, p)
          drawStamps(ctx, tip, stamps, done, upTo, scale)
          drawStamps(maskCtx, tip, local, done, upTo, scale)
          masked = true
          done = upTo
        },
        onComplete: () => {
          // Fade away whatever corners the hand missed, then hand over.
          run = animate(section, { opacity: 0 }, {
            duration: CLEAR,
            ease: 'easeOut',
            onComplete: () => {
              cancelAnimationFrame(frame)
              video.pause()
              onDone()
            },
          })
        },
      })
    }

    // After SHOW seconds of the splash (or if the flag can't play at all), reveal. The brush
    // loads meanwhile; the text (1.5s) has finished and holds its last frame by then.
    const tipReady = loadTip()
    const finish = () => {
      if (finished) return
      finished = true
      clearTimeout(cut)
      clearTimeout(mount)
      onReveal() // (already mounted if the flag played; App ignores a repeat)
      ;(async () => {
        if (anim.currentFrame < anim.totalFrames - 1) anim.goToAndStop(anim.totalFrames - 1, true)
        setRegistered(true)
        if (regRef.current) {
          // Into place at once: it's drawn into the still canvas from where it is now.
          regRef.current.style.transition = 'none'
          regRef.current.style.transform = 'translateY(0)'
        }
        const [tip, text] = await Promise.all([tipReady, snapshot(textRef.current!, scale)])
        reveal(tip, text)
      })()
    }
    // Timed from when the flag actually starts moving.
    let cut: ReturnType<typeof setTimeout> | undefined
    let textStart: ReturnType<typeof setTimeout> | undefined
    let mount: ReturnType<typeof setTimeout> | undefined
    const started = () => {
      clearTimeout(cut)
      cut = setTimeout(finish, SHOW * 1000)
      // Mount the first screen underneath (hidden by the splash) a little before the scribble,
      // so its setup isn't done in the reveal's first frames.
      mount = setTimeout(onReveal, (SHOW - MOUNT_AHEAD) * 1000)
      textStart = setTimeout(() => anim.play(), TEXT_DELAY * 1000)
    }
    video.addEventListener('playing', started, { once: true })
    video.addEventListener('error', finish)
    // Autoplay can be refused (e.g. Low Power Mode on iPhone): don't hold the experience on it.
    video.play().catch(finish)

    return () => {
      stopped = true
      clearTimeout(cut)
      clearTimeout(textStart)
      clearTimeout(mount)
      cancelAnimationFrame(frame)
      run?.stop()
      anim.destroy()
      video.removeEventListener('playing', started)
      video.removeEventListener('error', finish)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section
      ref={sectionRef}
      aria-label="Honeypot"
      className="absolute inset-0 z-50"
      style={{ background: revealing ? 'transparent' : ground }}
    >
      {/* The flag video, centred (by its waving area): it plays here, invisibly, and is shown
          through the flag canvas below (which sits exactly over it). */}
      <video
        ref={videoRef}
        src={flag}
        aria-hidden
        muted
        playsInline
        preload="auto"
        className="absolute top-1/2 left-1/2 max-w-none"
        style={{
          width: SIZE,
          height: SIZE,
          transform: `translate(${-50 - OFFSET.x * 100}%, ${-50 - OFFSET.y * 100}%)`,
          opacity: 0.001, // laid out and playing, but shown through the flag canvas (kept just above 0 so no browser skips decoding it)
        }}
      />
      {/* MAKE NO SMALL THINGS, small in the bottom-right corner. */}
      <div
        ref={textRef}
        aria-hidden
        className="absolute"
        style={{
          right: TEXT.margin,
          bottom: TEXT.margin,
          width: TEXT.w,
          height: TEXT.h,
          visibility: revealing ? 'hidden' : 'visible',
        }}
      />
      {/* ®, on THINGS' baseline just right of it: slides up into place (masked by its own box)
          once the text has finished. */}
      <div
        aria-hidden
        className="absolute overflow-hidden"
        style={{
          right: TEXT.margin - REG.gap - REG.size,
          bottom: TEXT.margin + TEXT.h - REG.baseline,
          width: REG.size,
          height: REG.size,
          visibility: revealing ? 'hidden' : 'visible',
        }}
      >
        <canvas
          ref={regRef}
          className="block size-full"
          style={{
            transform: registered ? 'translateY(0)' : 'translateY(100%)',
            transition: `transform ${REG.slide}s ${REG.ease}`,
          }}
        />
      </div>
      {/* The splash, lifted away by the scribble: the still parts, and the live flag over them. */}
      <canvas ref={canvasRef} aria-hidden className="absolute inset-0 size-full" />
      <canvas ref={flagRef} aria-hidden className="absolute" />
    </section>
  )
}
