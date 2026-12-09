import { animate, motion, motionValue, useMotionTemplate, useMotionValue, useTransform } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import paper from '../assets/booklet/paper.jpg'
import topSecret from '../assets/assess/top-secret.png'
import { Leaf, turnLeaf, type LeafState } from '../components/booklet/Leaf.tsx'
import { Paper, SpineGutter } from '../components/booklet/Pages.tsx'
import { RIFFLE_ART, RifflePage } from '../components/booklet/RifflePage.tsx'
import { COVER_H, COVER_W, OVERHANG, PAGE_H, PAGE_W, SCENE } from '../components/booklet/settings.ts'
import { MenuIcon } from '../components/Icons.tsx'
import { PillButton } from '../components/PillButton.tsx'
import { useMenu } from '../components/menu/Menu.tsx'
import { RoundStatus } from '../components/ask/RoundStatus.tsx'
import { Redact } from '../components/Redact.tsx'
import { ResultCard, preloadResultCards, type Result } from '../components/assess/ResultCard.tsx'

/**
 * Player 2 Accept (One), Figma 1314:2754: after the question has been asked ("Tap when
 * complete"), the other player judges the answer, in a second book: a black one.
 *
 * It plays like the handbook's arrival (Booklet.tsx), on the same 3D book: the closed black book
 * drops onto the table from above (askew, one edge landing first, a small bounce), a beat, then
 * it opens: the cover and a few pages turn while the camera pushes in to the open-page framing
 * (right page centred, 48px above centre, ×1.02, turned 3°). On that page, already printed as it
 * opens (like the booklet's pages): a TOP SECRET stamp, the question (under its marker bars,
 * unredacted once the book is open) and three answers.
 *
 * The cover is a plain black placeholder for now; the user is designing it.
 */

// For now the truth is the right answer (user, 2026-11-28); half-truth isn't wired up yet.
const ANSWERS: { text: string; result?: Result }[] = [
  { text: 'That was the truth', result: 'success' },
  { text: 'That was a lie', result: 'failure' },
  { text: 'That was a half–truth' },
]
const CLOSED = { s: 275 / COVER_W, y: 0, turn: 0 } // the closed book, as the handbook lands
const PAGE = { s: 1.02, y: -48, turn: 3 } // open on the page, as the foil screen
const FILLERS = 2 // pages riffled past on the way in
const FALL = 0.67 // s: drop, bounce and settle
const COVER_BEAT = 0.7 // s on the closed cover before it opens
const LEAF_GAP = 0.8 // px between stacked leaves
const ease = [0.22, 1, 0.36, 1] as const

/** Placeholder cover: black board with a soft sheen and a crisp edge, so it reads on the table. */
function BlackCover() {
  return (
    <div
      className="relative"
      style={{
        width: COVER_W,
        height: COVER_H,
        borderRadius: '0 24px 24px 0',
        background: 'linear-gradient(140deg, #2c2a2a 0%, #1f1d1d 40%, #171616 100%)',
        boxShadow: 'inset 0 0 0 1.5px rgba(255, 255, 255, 0.07), inset 16px 0 20px -14px rgba(0, 0, 0, 0.7)',
      }}
    >
      {/* Its title, one word to a line, centred on the cover (printed, so never redacted). The
          left padding matches the tracking after each last letter, so the words centre by their ink. */}
      <p className="absolute inset-0 flex flex-col items-center justify-center pl-[0.08em] text-center font-dreamboat text-[30px] leading-[1.15] tracking-[0.08em] text-commie-red uppercase">
        <span>Field</span>
        <span>Test</span>
        <span>WIP</span>
      </p>
    </div>
  )
}

/** Inside of the black cover. */
function BlackCoverInside() {
  return (
    <div
      style={{
        width: COVER_W,
        height: COVER_H,
        borderRadius: '24px 0 0 24px',
        background: 'radial-gradient(120% 90% at 30% 40%, #232121 0%, #181717 70%)',
        boxShadow: 'inset -14px 0 22px -14px rgba(0, 0, 0, 0.6)',
      }}
    />
  )
}

export function Assess() {
  const { open: openMenu } = useMenu()
  // Camera
  const camS = useMotionValue(CLOSED.s)
  const camY = useMotionValue(CLOSED.y)
  const turn = useMotionValue(CLOSED.turn)
  const camera = useMotionTemplate`translate3d(0px, ${camY}px, 0) scale(${camS}) rotateZ(${turn}deg)`
  // The book on the table (origin = the spine: centres the closed cover, then the open page)
  const bookX = useMotionValue(-COVER_W / 2)
  const z = useMotionValue(700)
  const spin = useMotionValue(-9)
  const tip = useMotionValue(12)
  const sceneOpacity = useMotionValue(0)
  const [open, setOpen] = useState(false)
  // The verdict, slammed down on top of the answers; the whole table jolts with it.
  const [result, setResult] = useState<Result | null>(null)
  const shakeX = useMotionValue(0)
  const shakeY = useMotionValue(0)

  // Leaves from the top of the stack down: the cover, then a few pages. The assessment page is
  // the base of the right-hand stack.
  const leafCount = 1 + FILLERS
  const leaves = useMemo<LeafState[]>(
    () => Array.from({ length: leafCount }, () => ({ progress: motionValue(0), flop: motionValue(0) })),
    [leafCount],
  )
  const baseVisibility = useTransform(leaves[leafCount - 1].progress, (p) => (p > 0 ? 'visible' : 'hidden'))
  const gutterVisibility = useTransform(leaves[0].progress, (p) => (p > 0.5 ? 'visible' : 'hidden'))

  useEffect(() => {
    preloadResultCards()
    let cancelled = false
    const wait = (sec: number) => new Promise((r) => setTimeout(r, sec * 1000))
    const decode = (src: string) => {
      const img = new Image()
      img.src = src
      return img.decode().catch(() => undefined)
    }
    ;(async () => {
      await Promise.all([document.fonts.ready, decode(paper), ...RIFFLE_ART.map(decode)])
      if (cancelled) return

      // 1. Drops in from above, slightly askew; one edge hits the table first, a small bounce.
      animate(sceneOpacity, 1, { duration: 0.12 })
      animate(spin, [-9, -2, 0], { duration: FALL * 0.9, times: [0, 0.55, 1], ease: 'easeOut' })
      animate(tip, [12, 0, -3, 0], { duration: FALL * 0.95, times: [0, 0.5, 0.7, 1], ease: 'easeOut' })
      await animate(z, [700, 0, 26, 0, 6, 0], {
        duration: FALL,
        times: [0, 0.46, 0.62, 0.77, 0.89, 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      })
      if (cancelled) return

      // 2. A beat on the cover.
      await wait(COVER_BEAT)
      if (cancelled) return

      // 3. Opens to the page in one movement: the pages lift while the cover is still turning,
      //    and the camera pushes in as they go (the handbook's opening).
      const OPEN = { cover: 0.85, firstPage: 0.28, page: 0.62, end: 1.05 }
      const stagger = FILLERS > 1 ? (OPEN.end - OPEN.firstPage - OPEN.page) / (FILLERS - 1) : 0
      const push = { duration: 1.3, ease, delay: 0.15 }
      // The question starts un-redacting just after the last page lands.
      wait(OPEN.end + 0.25).then(() => {
        if (!cancelled) setOpen(true)
      })
      await Promise.all([
        turnLeaf(leaves[0], 1, OPEN.cover, 6), // board cover: stiff
        ...leaves.slice(1).map((leaf, i) => wait(OPEN.firstPage + i * stagger).then(() => turnLeaf(leaf, 1, OPEN.page, 22))),
        animate(bookX, -PAGE_W / 2, push),
        animate(camS, PAGE.s, push),
        animate(camY, PAGE.y, push),
        animate(turn, PAGE.turn, push),
      ])
    })()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main aria-label="Your assessment" className="relative h-full w-full overflow-hidden bg-[#131212] select-none">
      {/* 3D stage, as the booklet's. */}
      <motion.div className="absolute inset-0" style={{ opacity: sceneOpacity, perspective: SCENE.lens, perspectiveOrigin: '50% 50%', x: shakeX, y: shakeY }}>
        <motion.div
          className="absolute top-1/2 left-1/2 will-change-transform"
          style={{ transform: camera, transformStyle: 'preserve-3d' }}
        >
          {/* The book. Origin = the spine. */}
          <motion.div
            className="absolute"
            style={{ left: 0, top: 0, x: bookX, z, rotateZ: spin, rotateX: tip, transformStyle: 'preserve-3d' }}
          >
            {/* Paper under the spine, so no hairline of table shows where the left and right
                pages meet (as the booklet). Only once the cover is open (it would stick out past
                the closed book). */}
            <motion.div className="absolute" style={{ left: 0, top: 0, visibility: gutterVisibility }}>
              <SpineGutter />
            </motion.div>

            {/* The assessment page: the base of the right-hand stack, shown once the page above
                it starts to lift (so it can't flicker through the stack). */}
            <motion.div className="absolute" style={{ left: 0, top: -PAGE_H / 2, visibility: baseVisibility }}>
              <Paper side="right">
                {/* The page's print (1314:2786): stamp, question and answers, 41px apart, from
                    y 207 on screen (135px down the page in this framing). Already printed on the
                    page as it opens (as the booklet's mission pages): the question sits under its
                    marker bars and is unredacted once the book is open. */}
                <div className="absolute top-[135px] left-1/2 flex -translate-x-1/2 flex-col items-center gap-[41px] text-black-tape">
                  {/* "TOP SECRET" grime (1314:2787): the print as ink on a clear ground, so it sits on the paper. */}
                  <img src={topSecret} alt="" draggable={false} className="h-[21px] w-[47px]" />
                  <Redact
                    as="p"
                    className="trim-cap w-[234px] text-center font-serif text-[18px] leading-[1.1] font-semibold"
                    start={open}
                    delay={0.1}
                    ignoreView
                  >
                    What’s your assessment of their response? Don’t let them fool you -
                  </Redact>

                  {/* Answers (1314:2789): 3.4px Black Tape outlines, 56.78px tall, 23.85px apart.
                      Tappable once the book is open. */}
                  <div className="flex flex-col items-center gap-[23.847px]" style={{ pointerEvents: open ? 'auto' : 'none' }}>
                    {ANSWERS.map((answer) => (
                      <motion.button
                        key={answer.text}
                        type="button"
                        onClick={() => {
                          if (!answer.result || result) return
                          setResult(answer.result)
                        }}
                        whileTap={{ scale: 0.96 }}
                        className="flex h-[56.78px] cursor-pointer items-center justify-center rounded-full border-[3.407px] border-black-tape p-[22.712px] font-display text-[18.169px] whitespace-nowrap uppercase"
                      >
                        <span className="cta-label trim-cap leading-none">{answer.text}</span>
                      </motion.button>
                    ))}
                  </div>
                </div>
              </Paper>
            </motion.div>

            {/* Leaves, bottom of the stack first; the cover is on top. */}
            {leaves
              .map((leaf, i) => ({ leaf, i }))
              .reverse()
              .map(({ leaf, i }) => (
                <Leaf
                  key={i}
                  progress={leaf.progress}
                  flop={leaf.flop}
                  bend={i === 0 ? 6 : 22}
                  zRight={(leafCount - i) * LEAF_GAP}
                  zLeft={(i + 1) * LEAF_GAP}
                  above={leaves[i - 1]?.progress}
                  below={leaves[i + 1]}
                  overhang={i === 0 ? OVERHANG : 0}
                  // The red book's riffled pages (illustration over lorem ipsum), here in greyscale.
                  front={
                    i === 0 ? (
                      <BlackCover />
                    ) : (
                      <Paper side="right">
                        <RifflePage grey art={RIFFLE_ART[(i - 1) % RIFFLE_ART.length]} />
                      </Paper>
                    )
                  }
                  // Printed on one side only, as the red book's: every page turned shows a plain back.
                  back={i === 0 ? <BlackCoverInside /> : <Paper side="left" />}
                />
              ))}
          </motion.div>
        </motion.div>
      </motion.div>

      {/* The round pill, still up from the Ask screen. */}
      <RoundStatus instant round={1} />

      {result && <ResultCard result={result} shake={{ x: shakeX, y: shakeY }} />}

      {/* Continue (1146:11097): at the foot of the screen, 354 wide, rising in once the card has
          been slammed down and the table has stopped shaking. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <motion.div
          className="w-full max-w-[354px]"
          initial={{ opacity: 0, y: 16 }}
          animate={result ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          transition={{ delay: result ? 0.6 : 0, duration: 0.5, ease }}
          style={{ pointerEvents: result ? 'auto' : 'none' }}
        >
          {/* On to round 2, roles reversed (Answer). */}
          <PillButton variant="beige" onClick={() => (location.hash = 'answer')}>
            <span className="cta-label trim-cap leading-none">Continue</span>
          </PillButton>
        </motion.div>
      </div>

      {/* Menu (129:235) */}
      <nav className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end px-6 pt-[max(24px,env(safe-area-inset-top))]">
        <motion.button
          type="button"
          aria-label="Open menu"
          onClick={openMenu}
          whileTap={{ scale: 0.9 }}
          className="pointer-events-auto flex size-[52px] cursor-pointer items-center justify-center rounded-full text-commie-red"
        >
          <MenuIcon />
        </motion.button>
      </nav>
    </main>
  )
}
