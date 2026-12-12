import { animate, motion, useMotionValue, type PanInfo } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CloseIcon } from '../Icons.tsx'
import { Redact } from '../Redact.tsx'
import { useContrast } from '../contrast.tsx'
import tornCard from '../../assets/guide/torn-card.png'
import tornLips from '../../assets/guide/torn-lips.svg'
import beigeMartini from '../../assets/ask/waiting-martini-beige.png'
import conversate from '../../assets/booklet/conversation-accessible.png'
import backPaper from '../../assets/guide/tactic-back-paper.png'
import backSnake from '../../assets/guide/tactic-back-snake.svg'
import backSnakeBlack from '../../assets/guide/tactic-back-snake-black.svg'
import backDots from '../../assets/guide/tactic-back-dots.svg'
import backDotsBlack from '../../assets/guide/tactic-back-dots-black.svg'
import frontPaper from '../../assets/guide/tactic-front.png'
import frontSnake from '../../assets/guide/tactic-front-snake.svg'
import frontRing from '../../assets/guide/tactic-front-ring.svg'
import stampSuccess from '../../assets/guide/stamp-success.png'
import stampFail from '../../assets/guide/stamp-fail.png'
import stampHands from '../../assets/guide/stamp-hands.png'
import stampDagger from '../../assets/guide/stamp-dagger.svg'

/**
 * Operations guide (from the menu; Figma "Operations Guide", 838:6441): six pages swiped
 * sideways, page dots at the bottom, the × back to the menu. Each page (404 × 892 in Figma) has
 * its art up top, placed as in Figma (px from the top, from the centre line), and its copy
 * anchored to the bottom, 64px above the dots, which sit 48px off the bottom. The copy un-redacts
 * the first time its page comes into view.
 */

type Page = {
  /** The page's name: not shown (user, 2026-12-12), but names its dot and the page for screen readers. */
  eyebrow: string
  /** Several strings: Figma's hand-broken lines, one per line. */
  title: string | string[]
  body: string[]
  /** Between the eyebrow/title group and the body: 48 on the first two pages, 42 after. */
  gap: number
  /** The title's measure, where Figma breaks it by hand (default 320). */
  titleWidth?: number
  art: ReactNode
}

const ease = [0.22, 1, 0.36, 1] as const

/** An element placed by its Figma box: `left` is from the frame's left edge (404 wide). */
function At({ left, top, w, h, children, className = '' }: { left: number; top: number; w: number; h: number; children: ReactNode; className?: string }) {
  return (
    <div className={`absolute ${className}`} style={{ left: `calc(50% + ${left - 202}px)`, top, width: w, height: h }}>
      {children}
    </div>
  )
}

function TornCard() {
  return (
    <>
      {/* 1205:2482: the torn red card, turned -6°. */}
      <At left={64.68} top={196.8} w={274.052} h={225.534} className="flex items-center justify-center">
        <img src={tornCard} alt="" draggable={false} className="h-[200px] w-[254.648px] max-w-none -rotate-6 object-cover select-none" />
      </At>
      {/* 1205:2499: the lips on it. */}
      <At left={202 - 0.25 - 90.506 / 2} top={280.27} w={90.506} h={49.463}>
        <img src={tornLips} alt="" draggable={false} className="block size-full select-none" />
      </At>
    </>
  )
}

/** The Charmer, back (1205:2626) behind front (1205:2531), as on the tactic screens. */
function TacticPair() {
  const { high } = useContrast() // the back's red print goes Black Tape, as on the real card
  const tips = ['Use open body language.', 'Make strong eye contact.', 'Let them talk more than you do.', 'Nod, smile, and listen actively.']
  return (
    <>
      <At left={128.23} top={178.15} w={216.767} h={293.922} className="on-paper text-commie-red">
        <img src={backPaper} alt="" draggable={false} className="absolute inset-0 size-full max-w-none object-contain select-none" />
        <div className="absolute rounded-[9.797px] border-[1.837px] border-current" style={{ left: 23.27, top: 16.53, width: 170.23, height: 260.856 }} />
        <div className="absolute bg-current" style={{ left: 22.04, top: 232.07, width: 172.679, height: 1.837 }} />
        <div className="absolute bg-current" style={{ left: 66.75, top: 232.69, width: 1.837, height: 45.925 }} />
        <div
          className="trim-cap absolute w-[97.974px] -translate-y-1/2 text-left font-lennon text-[11.022px] leading-none uppercase"
          style={{ left: 82.05, top: 255.65 }}
        >
          <p>THE</p>
          <p>CHARMER</p>
        </div>
        <img
          src={high ? backSnakeBlack : backSnake}
          alt=""
          draggable={false}
          className="absolute -scale-y-100 select-none"
          style={{ left: '16.14%', right: '74.29%', top: '83.53%', bottom: '9.87%', width: 'auto', height: 'auto' }}
        />
        <div className="absolute flex items-center justify-center" style={{ left: 22.04, top: 16.53, width: 172.679, height: 216.155 }}>
          <div className="flex w-[121.243px] flex-col gap-[12.1px] text-left font-serif text-[11.022px] leading-[1.1] font-bold">
            {tips.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        </div>
        <img src={high ? backDotsBlack : backDots} alt="" draggable={false} className="absolute select-none" style={{ left: 47.76, top: 88.18, width: 120.63, height: 73.48 }} />
      </At>
      <At left={59.5} top={141.03} w={246.303} h={314.97} className="flex items-center justify-center">
        <div className="relative flex h-[293.922px] w-[216.767px] -rotate-6 flex-col items-center p-[25.718px] text-case-file-beige">
          <img src={frontPaper} alt="" draggable={false} className="absolute inset-0 size-full max-w-none object-contain select-none" />
          <div className="relative flex w-[153.084px] flex-1 flex-col justify-between text-left">
            <div className="trim-cap font-lennon text-[19.485px] leading-none whitespace-nowrap uppercase">
              <p>THE</p>
              <p>CHARMER.</p>
            </div>
            <div className="flex flex-col gap-[6.123px]">
              <p className="trim-cap font-serif text-[8.573px] leading-none font-medium">INSTRUCTIONS,</p>
              <p className="trim-cap font-serif text-[15.921px] leading-none font-bold">Make them feel like they’re the only person in
                <br />
                the room.
              </p>
            </div>
            <div className="flex items-end justify-between">
              <div className="relative h-[37.965px] w-[36.74px]">
                <img src={frontRing} alt="" draggable={false} className="absolute inset-0 size-full select-none" />
                <img src={frontSnake} alt="" draggable={false} className="absolute h-[24.052px] w-[25.72px] -scale-y-100 select-none" style={{ left: 5.51, top: 6.74 }} />
              </div>
              <p className="trim-cap font-serif text-[4.899px] leading-none font-medium whitespace-nowrap">DEPT. OF HAVOC</p>
            </div>
          </div>
        </div>
      </At>
    </>
  )
}

/** The illustration on pages 3–5, centred: the accessible versions in both modes (user,
 *  2026-12-12). The beige martini (beigemartini.png, standing in for Figma's red hand) is cropped
 *  to the drawing, so it takes a 160px box from 150px down; the conversate drawing has margin in
 *  its 3:4 image, so it takes a 190px box from 130px down. Both drawings land about the same size. */
const ART = {
  martini: { top: 150, h: 160, w: (160 * 380) / 600 },
  framed: { top: 130, h: 190, w: (190 * 3) / 4 },
}
function Hand({ src = beigeMartini }: { src?: string }) {
  const box = src === beigeMartini ? ART.martini : ART.framed
  return (
    <At left={202 - box.w / 2} top={box.top} w={box.w} h={box.h}>
      <img src={src} alt="" draggable={false} className="size-full object-contain select-none" />
    </At>
  )
}

/** One stamp (Stamp/Success, Stamp/Fail): 102 × 123, its label up the right edge. */
function Stamp({ src, label, labelAt, children }: { src: string; label: string; labelAt: { left: number; align: 'center' | 'right' }; children: ReactNode }) {
  return (
    <div className="relative h-[123px] w-[102px]">
      <img src={src} alt="" draggable={false} className="absolute top-0 left-0 w-full select-none" style={{ aspectRatio: '1100 / 1329' }} />
      <div
        className={`absolute flex h-[38px] w-[10px] items-center justify-center ${labelAt.align === 'center' ? '-translate-x-1/2' : '-translate-x-full'}`}
        style={{ left: labelAt.left, top: 70 }}
      >
        <p
          className="h-[10px] w-[38px] shrink-0 rotate-90 font-display text-[8px] leading-[1.1] tracking-[-0.48px] text-case-file-beige"
          style={{ textAlign: labelAt.align }}
        >
          {label}
        </p>
      </div>
      {children}
    </div>
  )
}

function Stamps() {
  return (
    <>
      <At left={97} top={205} w={113.331} h={132.219} className="flex items-center justify-center">
        <div className="rotate-[-5.51deg]">
          <Stamp src={stampSuccess} label="SUCCESS" labelAt={{ left: 84, align: 'center' }}>
            <img src={stampHands} alt="" draggable={false} className="absolute object-cover select-none" style={{ left: '7.84%', right: '15.69%', top: '22.36%', bottom: '18.29%', width: 'auto', height: 'auto' }} />
          </Stamp>
        </div>
      </At>
      <At left={192} top={241} w={114.941} h={133.498} className="flex items-center justify-center">
        <div className="rotate-[6.33deg]">
          <Stamp src={stampFail} label="FAILURE" labelAt={{ left: 89, align: 'right' }}>
            <img src={stampDagger} alt="" draggable={false} className="absolute select-none" style={{ left: '14.71%', right: '26.47%', top: '39.03%', bottom: '12.15%', width: 'auto', height: 'auto' }} />
          </Stamp>
        </div>
      </At>
    </>
  )
}

const PAGES: Page[] = [
  {
    eyebrow: 'The game',
    title: 'In this GAME conversation is your greatest weapon.',
    body: ['Derail, confuse and mislead your opposing agent - without them doing the same to you.', 'There are 3 key components to the game - Tactics, Questions, Answers.'],
    gap: 48,
    art: <TornCard />,
  },
  {
    eyebrow: 'Tactics',
    title: 'TACTICS are a guide for how to act during the engagement.',
    body: ['Use your tactic throughout conversation to shape your approach in the game.'],
    gap: 48,
    art: <TacticPair />,
  },
  {
    eyebrow: 'Questions',
    title: 'A QUESTION is posed to the opposing agent.',
    body: [
      'They will be under instructions to tell the truth, lie, or give a half truth.',
      'Listen carefully to work out which is which. Ask probing questions to get to the truth.',
      'Then make your decision; a lie, the truth or half truth?',
    ],
    gap: 42,
    art: <Hand src={conversate} />, // the accessible conversate drawing, in both modes
  },
  {
    eyebrow: 'Answers',
    title: 'For your turn, you’ll ANSWER a question by your opposing agent.',
    body: [
      'You will receive one of three orders from HQ on how to respond:',
      'TRUTH: Honest. The whole truth. But make them think you’re lying.',
      'LIE: Flat out lie. But convincingly.',
      'HALF TRUTH: Tell the truth, but lie outrageously about the details.',
    ],
    gap: 42,
    art: <Hand />,
  },
  {
    eyebrow: 'Codewords',
    title: 'Occasionally players will be given a CODEWORD.',
    body: [
      'They are an innocuous but unusual word that you must try to slip into the conversation.',
      'Players who manage to sneak a codeword past their opposing agent earn bonus points.',
    ],
    gap: 42,
    art: <Hand />,
  },
  {
    eyebrow: 'End game',
    title: 'The game track POINTS for each encounter.',
    body: ['After 5 rounds, the points determine which agent has successfully outplayed the other.', 'As to what happens next? That’s for the two of you to decide...'],
    gap: 42,
    art: <Stamps />,
  },
]

// Only the titles take the marker reveal (user, 2026-12-12): the number and body fade in.
const fadeIn = (seen: boolean, delay: number) => ({
  initial: { opacity: 0 },
  animate: { opacity: seen ? 1 : 0 },
  transition: { duration: 0.5, delay, ease: 'easeOut' as const },
})

// The dots sit 48px off the bottom; the copy ends 64px above them.
const DOTS_BOTTOM = 'max(48px, env(safe-area-inset-bottom))'

function GuidePage({ page, number, seen }: { page: Page; number: number; seen: boolean }) {
  return (
    <div className="relative h-full w-full shrink-0 overflow-hidden">
      {page.art}
      <div
        className="absolute inset-x-0 flex flex-col items-center px-[42px] text-center text-commie-red"
        style={{ bottom: `calc(${DOTS_BOTTOM} + 8px + 64px)`, gap: page.gap }}
      >
        <div className="flex flex-col items-center gap-[24px]">
          {/* The page number, in a filled 32px circle (user, 2026-12-12). No eyebrow under it. */}
          <motion.span
              aria-hidden
              className="flex size-[32px] items-center justify-center rounded-full bg-case-file-beige font-display text-[14px] leading-none text-black-tape"
              {...fadeIn(seen, 0)}
            >
              {/* Trimmed to the cap height, so the figure sits in the circle's optical middle. */}
              <span className="trim-cap leading-none">{number}</span>
            </motion.span>
          <div style={{ width: page.titleWidth ?? 320 }}>
            <h3 className="trim-cap font-serif text-[24px] leading-[1.15] font-bold text-case-file-beige">
              {[page.title].flat().map((line, i) => (
                <Redact key={i} as="span" className="block" start={seen} delay={0.08 + i * 0.08} ignoreView>
                  {line}
                </Redact>
              ))}
            </h3>
          </div>
        </div>
        {/* A blank 1.3 line between paragraphs, as in Figma: ~31px between the trimmed lines. */}
        <div className="flex w-full flex-col gap-[31px] text-charcoal">
          {page.body.map((para, i) => (
            <motion.p key={i} className="trim-cap font-serif text-[16px] leading-[1.3] font-medium" {...fadeIn(seen, 0.3 + i * 0.1)}>
              {para}
            </motion.p>
          ))}
        </div>
      </div>
    </div>
  )
}

export function OperationsGuide({ onClose }: { onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]))
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(402)
  const x = useMotionValue(0)

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setWidth(el.clientWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Settle on the current page (after a swipe, a dot tap or a resize).
  useEffect(() => {
    const controls = animate(x, -index * width, { type: 'spring', stiffness: 380, damping: 40 })
    setSeen((s) => (s.has(index) ? s : new Set(s).add(index)))
    return () => controls.stop()
  }, [index, width, x])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const swipe = info.offset.x + info.velocity.x * 0.2
    const next = swipe < -width * 0.2 ? index + 1 : swipe > width * 0.2 ? index - 1 : index
    const clamped = Math.max(0, Math.min(PAGES.length - 1, next))
    if (clamped === index) animate(x, -index * width, { type: 'spring', stiffness: 380, damping: 40 })
    setIndex(clamped)
  }

  return (
    <motion.section
      aria-label="Operations guide"
      className="absolute inset-0 z-50 overflow-hidden bg-black-tape"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <div ref={box} className="absolute inset-0">
        <motion.div
          className="flex h-full touch-pan-y"
          style={{ x, width: width * PAGES.length }}
          drag="x"
          dragConstraints={{ left: -(PAGES.length - 1) * width, right: 0 }}
          dragElastic={0.12}
          dragMomentum={false}
          onDragEnd={onDragEnd}
        >
          {PAGES.map((page, i) => (
            <div key={page.eyebrow} className="h-full" style={{ width }} aria-hidden={i !== index}>
              <GuidePage page={page} number={i + 1} seen={seen.has(i)} />
            </div>
          ))}
        </motion.div>
      </div>

      {/* Top bar: the heading in the round pill's styling, as on Accessibility (one step darker than this Black Tape screen, so it still reads), opposite the ×. */}
      <nav className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-6 pt-[max(24px,env(safe-area-inset-top))]">
        <h2 className="flex h-[36px] items-center rounded-full bg-[#131212] px-[16px] font-display text-[12px] whitespace-nowrap text-commie-red uppercase">
          <span className="cta-label trim-cap leading-none">Operations guide</span>
        </h2>
        <motion.button
          type="button"
          aria-label="Back to the menu"
          onClick={onClose}
          whileTap={{ scale: 0.9 }}
          className="flex size-[52px] cursor-pointer items-center justify-center rounded-full text-commie-red"
        >
          <CloseIcon />
        </motion.button>
      </nav>

      {/* Page dots (838:6449): 8px, the current one 30px wide, 12px apart. Tap to jump. */}
      <div role="tablist" aria-label="Guide pages" className="absolute inset-x-0 flex justify-center" style={{ bottom: DOTS_BOTTOM }}>
        <div className="flex gap-[12px]">
          {PAGES.map((page, i) => (
            <motion.button
              key={page.eyebrow}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={page.eyebrow}
              onClick={() => setIndex(i)}
              className="hc-beige h-[8px] cursor-pointer rounded-full bg-charcoal"
              initial={false}
              animate={{ width: i === index ? 30 : 8 }}
              transition={{ duration: 0.35, ease }}
            />
          ))}
        </div>
      </div>
    </motion.section>
  )
}
