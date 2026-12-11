import { animate, motion, useMotionValue, type MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import cardFront from '../../assets/foil/card-front.webp'
import cardBack from '../../assets/foil/card-back.webp'
import cardBackBlack from '../../assets/foil/card-back-black.webp'
import cardBackMask from '../../assets/foil/card-back-mask.webp'
import snakeBeige from '../../assets/foil/snake-beige.svg'
import snakeRed from '../../assets/foil/snake-red.svg'
import snakeBlack from '../../assets/foil/snake-black.svg'
import { useContrast } from '../contrast.tsx'
import snakeRing from '../../assets/foil/snake-ring.svg'

/**
 * Tactic card "The Charmer".
 *   Front (Figma 1135:9975): red card — title, instruction, emblem, "Dept. of Havoc".
 *     Card stock: Honeypot/_assets/card stock.png (708 × 960, i.e. 2× the box).
 *   Back  (Figma 1293:1421): beige card — four tips, framed, with the title panel.
 *     Card stock: Honeypot/_assets/card back.png (frame and panel lines are printed in the art).
 * The box is Figma's 354 × 480; corners are baked into the art. The card's text is never
 * redacted (unlike the rest of the app's live text): it's printed on the card.
 */

export const CARD_W = 354
export const CARD_H = 480
/**
 * Shadow under the card. A drop-shadow follows the art's own outline (and the back's mask), so
 * it hugs the rounded corners exactly. (A box-shadow on a separate rounded box left a sliver of
 * un-shadowed page between the box and the card's edge, which read as a white rim.)
 */
const SHADOW = 'drop-shadow(0 22px 18px rgba(0, 0, 0, 0.5))'

/** Paper colour of the back art near its edges: fills slivers where the art is smaller. */
const BACK_PAPER = '#f5eee4'

/** The card's outline (its front art), for a shadow cast separately on the table. */
export const CARD_SHAPE = cardFront

/**
 * `labelled`: the front gains a "Your tactic:" tag above the title (as on the Ask screen).
 * `turn`: the flip's rotateY (0 → 180), for a caller that casts the card's shadow itself (then
 * pass `shadow={false}`: the faces' own drop-shadow would be carried up with the card).
 */
export function TacticCard({
  flipped,
  labelled = false,
  turn,
  shadow = true,
}: {
  flipped: boolean
  labelled?: boolean
  turn?: MotionValue<number>
  shadow?: boolean
}) {
  const own = useMotionValue(flipped ? 180 : 0)
  const rotateY = turn ?? own
  // The question card's flip (AskCard's FLIP): it lifts 90px toward the camera as it turns and
  // settles back down as it lands.
  const z = useMotionValue(0)
  const first = useRef(true)
  useEffect(() => {
    const run = animate(rotateY, flipped ? 180 : 0, { duration: 0.7, ease: [0.4, 0, 0.2, 1] })
    if (first.current) first.current = false
    else animate(z, [0, 90, 0], { duration: 0.7, ease: 'easeInOut' })
    return () => run.stop()
  }, [flipped, rotateY]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <motion.div className="relative size-full" style={{ transformStyle: 'preserve-3d', rotateY, z }}>
      <Face shadow={shadow}>
        <Front labelled={labelled} />
      </Face>
      <Face back shadow={shadow}>
        <Back />
      </Face>
    </motion.div>
  )
}

function Face({ back = false, shadow, children }: { back?: boolean; shadow: boolean; children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-0"
      style={{
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        transform: back ? 'rotateY(180deg)' : undefined,
        filter: shadow ? SHADOW : undefined,
      }}
    >
      {children}
    </div>
  )
}

/** Front — 1135:9975 */
function Front({ labelled }: { labelled: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center p-[42px] text-left text-case-file-beige">
      <img src={cardFront} alt="" draggable={false} className="absolute inset-0 size-full object-contain select-none" />
      <div className="relative flex w-[250px] flex-1 flex-col items-start justify-between">
        <div className="flex flex-col items-start">
          {/* Figma 1299:2120: beige tag, 24px above the title. Grows in once the card has tucked away and come to rest. */}
          <motion.div
            className="overflow-hidden"
            initial={false}
            animate={labelled ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="on-paper mb-[24px] rounded-[2px] bg-case-file-beige p-[7px] font-serif text-[18px] leading-none font-semibold text-commie-red">
              <span className="trim-cap block">Your tactic:</span>
            </p>
          </motion.div>
          <div className="trim-cap font-lennon text-[31.8px] leading-none uppercase">
            <p>THE</p>
            <p>CHARMER.</p>
          </div>
        </div>
        <div className="flex w-full flex-col gap-[16px] leading-none">
          <p className="trim-cap font-serif text-[14px] font-medium">INSTRUCTIONS,</p>
          <p className="trim-cap font-serif text-[26px] font-bold">
            Make them feel like they’re the only person in the room.
          </p>
        </div>
        <div className="flex w-full items-end justify-between">
          {/* Emblem: snake in a ring */}
          <div className="relative h-[62px] w-[60px]">
            <img src={snakeRing} alt="" draggable={false} className="absolute -top-[1.5px] -left-[1.5px] h-[65px] w-[63px]" />
            <img
              src={snakeBeige}
              alt=""
              draggable={false}
              className="absolute top-[11px] left-[9px] h-[40.3px] w-[43px] -scale-y-100"
            />
          </div>
          <p className="trim-cap font-serif text-[8px] leading-none font-medium">DEPT. OF HAVOC</p>
        </div>
      </div>
    </div>
  )
}

/** Back — 1293:1421 */
function Back() {
  const { high } = useContrast() // high contrast: frame and snake in Black Tape, like the print
  const tips = [
    'Use open body language.',
    'Make strong eye contact.',
    'Let them talk more than you do.',
    'Nod, smile, and listen actively.',
  ]
  return (
    <div
      className="on-paper absolute inset-0 text-left text-commie-red"
      style={{
        // Front outline, mirrored: trims the back art where it sticks out past it…
        maskImage: `url(${cardBackMask})`,
        WebkitMaskImage: `url(${cardBackMask})`,
        maskSize: '100% 100%',
        WebkitMaskSize: '100% 100%',
      }}
    >
      {/* …and this paper layer fills the slivers where the art falls short of it. */}
      <div className="absolute inset-0" style={{ background: BACK_PAPER }} />
      <img src={high ? cardBackBlack : cardBack} alt="" draggable={false} className="absolute inset-0 size-full object-contain select-none" />
      {/* (Frame and title-panel lines are part of the card art.) */}
      <img src={high ? snakeBlack : snakeRed} alt="" draggable={false} className="absolute top-[401px] left-[57px] h-[31.7px] w-[33.9px] -scale-y-100" />
      <div className="trim-cap absolute top-[417.5px] left-[134px] w-[160px] -translate-y-1/2 font-lennon text-[18px] leading-none uppercase">
        <p>THE</p>
        <p>CHARMER</p>
      </div>
      {/* Tips */}
      <div className="absolute top-[27px] left-[36px] flex h-[353px] w-[282px] items-center justify-center">
        <div className="flex w-[198px] flex-col gap-[19.8px] font-serif text-[18px] leading-[1.1] font-bold">
          {tips.map((tip) => (
            <p key={tip}>{tip}</p>
          ))}
        </div>
      </div>
    </div>
  )
}
