import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react'
import { useEffect } from 'react'
import green from '../../assets/assess/card-green.webp'
import red from '../../assets/assess/card-red.webp'
import hands from '../../assets/assess/hands.png'
import dagger from '../../assets/assess/dagger.svg'

/**
 * Result cards (Figma "Field Test"): Card/Result/Success02 (1082:7416, green, turned −4.05°) and
 * Card/Result/Failure02 (1082:7522, red, turned 5.78°). 354 × 480, the card stock art inside at
 * its own aspect (as in Figma), Case File Beige print. Printed card: never redacted.
 *
 * It's SLAMMED down onto the table over the answers: brought down hard from above (and from the
 * player's side, below the screen), accelerating all the way, it hits flat with a jolt, the
 * book and everything on the table jumps (`shake`), and the card skids a touch and settles.
 *
 * Its shadow lies on the table (it isn't carried with the card): lit from the top left, it's
 * big, soft, faint and well off to the side while the card is up near the camera, and draws in,
 * sharpens and darkens as the card comes down, ending as a tight contact shadow at the card's
 * edge plus a faint ambient darkening around it.
 */

export type Result = 'success' | 'failure'

/** Fetch the cards' art and fonts ahead (call while the question is up), so a slam never shows a blank or fallback-font card. */
export function preloadResultCards() {
  for (const src of [green, red, hands, dagger]) new Image().src = src
  for (const font of ['34px "TAY Lennon"', '700 18px Prelom', '10px "TAY Wingman"']) document.fonts.load(font).catch(() => undefined)
}

const W = 354
const H = 480
// The shadow, in a warm dark (it lies on cream paper, so it shouldn't read as grey), in two layers
// whose look follows the card's height above the table (z, 0…SLAM.from.z).
const SHADOW_INK = 'rgb(38, 22, 14)'
const LIGHT = { x: 0.08, y: 0.12 } // shadow offset per px of height (light from the top left)

const CARDS = {
  success: {
    art: green,
    turn: -4.05,
    pad: 'p-[42px]',
    labelTop: 40,
    labelH: 43,
    label: 'Success',
    icon: <img src={hands} alt="" draggable={false} className="h-[82px] w-[87.68px] object-cover" />,
    heading: ['You', 'caught them in', 'a lie!'],
    body: ['Our intel confirms it.', 'They tried to mix fact with fiction, but you separated the signal from the noise.'],
  },
  failure: {
    art: red,
    turn: 5.78,
    pad: 'px-[42px] py-[32px]',
    labelTop: 32,
    labelH: 40,
    label: 'Failure',
    icon: (
      <div className="relative h-[68.131px] w-[68.071px]">
        <img src={dagger} alt="" draggable={false} className="absolute inset-[-1.9%] block size-[103.8%] max-w-none" />
      </div>
    ),
    heading: ['They', 'saw right through you!'],
    body: ['You tried to throw them for a loop. They didn’t even blink. You failed. Miserably. Unless… they’re starting to get under your skin?'],
  },
}

// The slam: from up near the camera, accelerating into the table.
const SLAM = {
  from: { z: 520, y: 470, spin: 14 }, // above the table (≈1.9× near the camera), coming up from the player's side
  down: 0.26, // s: from the hand to the table (all acceleration)
  settle: 0.32, // s: the rebound and skid after impact
}

export function ResultCard({ result, shake }: { result: Result; shake: { x: MotionValue<number>; y: MotionValue<number> } }) {
  const card = CARDS[result]
  const z = useMotionValue(SLAM.from.z)
  const y = useMotionValue(SLAM.from.y)
  const spin = useMotionValue(card.turn + SLAM.from.spin)
  const scale = useMotionValue(1)

  // The shadow on the table, from the card's height. Ambient: a faint, wide darkening that grows,
  // softens and slides off with height. Contact: the hard dark line where the card meets the
  // paper, there only while it's (almost) touching.
  const lift = useTransform(z, (v) => Math.max(0, v) / SLAM.from.z) // 0 on the table … 1 at the top
  const ambientX = useTransform(z, (v) => 3 + v * LIGHT.x)
  const ambientY = useTransform(z, (v) => 6 + v * LIGHT.y)
  const ambientBlur = useTransform(lift, (k) => `blur(${9 + 30 * k}px)`)
  const ambientOpacity = useTransform(lift, (k) => 0.3 * (1 - 0.65 * k))
  const ambientScale = useTransform(lift, (k) => 1.01 + 0.06 * k)
  const contactBlur = useTransform(z, (v) => `blur(${Math.min(1.2 + v * 0.25, 6)}px)`)
  const contactOpacity = useTransform(z, (v) => 0.6 * Math.max(0, 1 - v / 24))

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const hit = [0.6, 0, 1, 0.6] as const // pure acceleration: a slam, not a drop
      animate(y, 0, { duration: SLAM.down, ease: hit })
      animate(spin, card.turn + 1.2, { duration: SLAM.down, ease: hit })
      await animate(z, 0, { duration: SLAM.down, ease: hit })
      if (cancelled) return
      // Impact: the card flattens a hair and bounces barely off the table; the spin carried in
      // makes it skid a little further round, then settle.
      animate(scale, [0.985, 1.006, 1], { duration: SLAM.settle * 0.7, times: [0, 0.45, 1], ease: 'easeOut' })
      animate(z, [0, 7, 0], { duration: SLAM.settle * 0.6, times: [0, 0.4, 1], ease: ['easeOut', 'easeIn'] })
      animate(spin, card.turn, { duration: SLAM.settle, ease: [0.2, 0.8, 0.3, 1] })
      // Everything on the table jumps with the impact.
      animate(shake.y, [0, 7, -4, 2, -1, 0], { duration: 0.32, ease: 'easeOut' })
      animate(shake.x, [0, -4, 3, -1.5, 0.5, 0], { duration: 0.32, ease: 'easeOut' })
    })()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    // Centred on the screen; its own perspective so the slam reads in 3D.
    <div
      className="pointer-events-none absolute top-1/2 left-1/2 z-10"
      style={{ width: 0, height: 0, perspective: 1100, perspectiveOrigin: '0 0' }}
    >
      {/* The shadow: on the table (no z), under wherever the card is. */}
      <motion.div
        aria-hidden
        className="absolute"
        style={{ left: -W / 2, top: -H / 2, width: W, height: H, y, rotate: spin }}
      >
        <motion.div
          className="absolute inset-0"
          style={{ x: ambientX, y: ambientY, scale: ambientScale, filter: ambientBlur, opacity: ambientOpacity }}
        >
          <CardShape art={card.art} />
        </motion.div>
        <motion.div
          className="absolute inset-0"
          style={{ x: 1.5, y: 3, filter: contactBlur, opacity: contactOpacity }}
        >
          <CardShape art={card.art} />
        </motion.div>
      </motion.div>
      <motion.div
        role="status"
        aria-label={`${card.label}: ${card.heading.join(' ')}`}
        className="pointer-events-auto absolute flex flex-col items-center rounded-[14px]"
        style={{ left: -W / 2, top: -H / 2, width: W, height: H, z, y, rotate: spin, scale }}
      >
        <div className={`relative flex min-h-px w-[354px] flex-1 flex-col items-center justify-center gap-[24px] overflow-clip rounded-[14px] ${card.pad}`}>
          <img
            src={card.art}
            alt=""
            draggable={false}
            className="pointer-events-none absolute inset-0 size-full max-w-none object-contain select-none"
          />
          <div className="relative flex min-h-px flex-1 flex-col items-center justify-between text-case-file-beige">
            <div className="flex w-full flex-col items-start justify-center gap-[10px]">
              {card.icon}
              {/* Two empty lines above the heading, as set in Figma. */}
              <div className="trim-cap w-[264px] font-lennon text-[34px] leading-[1.1] uppercase">
                <p>{'​'}</p>
                <p>{'​'}</p>
                {card.heading.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            </div>
            <div className="trim-cap w-[264px] font-serif text-[18px] leading-[1.1] font-bold">
              {card.body.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
          {/* SUCCESS / FAILURE, running down the right edge. */}
          <div
            className="absolute flex w-[11px] items-center justify-center"
            style={{ left: 298, top: card.labelTop, height: card.labelH }}
          >
            <p className="rotate-90 font-display text-[10px] leading-[1.1] tracking-[-0.6px] whitespace-nowrap text-case-file-beige uppercase">
              {card.label}
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

/** The card's exact outline (from its art), filled with shadow ink. Blur goes on a parent: a filter on the masked element itself would be cut off by the mask. */
function CardShape({ art }: { art: string }) {
  const mask = `url(${art}) center / contain no-repeat`
  return <div className="absolute inset-0" style={{ background: SHADOW_INK, mask, WebkitMask: mask }} />
}
