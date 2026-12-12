import {
  animate,
  motion,
  motionValue,
  useMotionTemplate,
  useMotionValue,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import operative from '../assets/booklet/operative.png'
import charm from '../assets/booklet/charm.png'
import charmAccessible from '../assets/booklet/charm-accessible.png'
import cheers from '../assets/booklet/cheers.png'
import conversation from '../assets/booklet/conversation.png'
import conversationAccessible from '../assets/booklet/conversation-accessible.png'
import operativeAccessible from '../assets/booklet/operative-accessible.png'
import cover from '../assets/booklet/cover.webp'
import lipstick from '../assets/foil/lipstick.png'
import paper from '../assets/booklet/paper.jpg'
import { Leaf, turnLeaf, type LeafState } from '../components/booklet/Leaf.tsx'
import { RIFFLE_ART, RifflePage } from '../components/booklet/RifflePage.tsx'
import { CoverFront, CoverInside, Paper, SpineGutter } from '../components/booklet/Pages.tsx'
import { COVER_H, COVER_W, OVERHANG, PAGE_H, PAGE_W, SCENE } from '../components/booklet/settings.ts'
import { Redact } from '../components/Redact.tsx'
import { BLINDS, CoverBlinds, DeskBlinds, useBlinds } from '../components/booklet/BlindShadows.tsx'
import { useContrast, useLiveRed } from '../components/contrast.tsx'
import { PageCurl } from '../components/booklet/PageCurl.tsx'
import { MenuIcon } from '../components/Icons.tsx'
import { useMenu } from '../components/menu/Menu.tsx'
import { PackMarker, TACTIC_INSTRUCTION, TacticHeading } from '../components/foil/TacticPage.tsx'
import { requestMotionAccess } from '../components/foil/motionAccess.ts'

/**
 * Figma: "Booklet 1" (1288:991) → open page "Player 1 Accept (One)" (1121:9163).
 *
 * Sequence: the handbook falls straight down from above, slightly askew, bounces on an
 * invisible desk and settles exactly as framed in "Booklet 1" → a beat to read the cover →
 * one smooth opening to the first mission page, with the camera pushing in to the mockup's
 * open-book framing as the pages turn → the text is un-redacted → the pagination appears.
 *
 * Then the mission pages can be swiped: drag a page and it lifts and follows your finger;
 * let go before the threshold and it springs back, past it (or with a flick) and it turns.
 *
 * Built with CSS 3D + Motion: a perspective stage, a "camera" layer, and leaves hinged at
 * the spine. No WebGL.
 */

const ease = [0.22, 1, 0.36, 1] as const
const LEAF_GAP = 0.8 // px between stacked leaves

// Camera framings (scale is relative to the page's zoomed-in size).
const CLOSED = { s: 275 / COVER_W, y: 0 } // "Booklet 1": cover 275 × 444, centred, upright
const PAGE = { s: 1.02, y: -48, turn: 3 } // "Player 1 Accept (One)": open page, turned 3°

/** The corner curl on the first two mission pages (px folded along each edge, at page size). */
const CURL_PAGES = 2
const CURL = {
  after: 0.6, // s after swiping is enabled before it first appears
  rest: 26, // the small dog-ear it settles at
  peek: 48, // how far it peels up each time it beckons
  every: 2.6, // s between beckons
}

const FALL = 0.67 // seconds for the drop, bounce and settle
// Seconds on the closed cover before it opens: the blind shadows roll off it (BlindShadows),
// then a moment in full light.
const COVER_BEAT = BLINDS.delay + BLINDS.coverLag + BLINDS.duration + 0.35

// Swiping between mission pages.
// Accept mission: the remaining pages turn over, a beat, then the foil pack falls (≈0.58s in all).
// Accept mission → the foil screen (from page 1: 2 × stagger + turn + pause ≈ 0.62s; was 0.82s).
const ACCEPT = { turn: 0.38, pause: 0.08, stagger: 0.08 }
const SWIPE = {
  distance: 280, // px of drag for a full page turn
  commit: 0.22, // fraction of `distance` (~60px) past which letting go turns the page
  flick: 450, // px/s: a quick flick turns the page even below the threshold
  maxLift: 0.92, // how far a page follows the finger before you let go (nearly all the way over: free to play with)
  bend: 14, // floppiness of a swiped page
  turn: 0.42, // seconds to finish a committed turn
}

/**
 * Mission pages: a large pencil illustration, the copy under it, and BURN AFTER READING.
 *   Every page is laid out as "Player 1 Accept (One)" (1121:9163): the illustration at the top,
 *   the copy at the foot, so the art and the copy's last baseline sit at the same height on all
 *   three pages (Figma centres pages 2 and 3, which left page 3's copy higher than the others').
 * Copy comes in groups. `display` lines are TAY Dreamboat 24 (the big words), `serif` lines
 * Prelom SemiBold at `size`. Every line is trimmed to its capitals and baseline, and the lines
 * are LINE_GAP apart (baseline to the next line's capitals), so the spacing is the same whichever
 * fonts meet: the two faces' different ascent and descent no longer show as uneven leading.
 */
type Line = { style: 'serif' | 'display'; text: string; size?: 18 | 24 }
type Mission = {
  art: string
  /** The high contrast version of the illustration, where there is one. */
  artHigh?: string
  /** The art's box width (339 tall). Default 212, which crops a 3:4 illustration's sides; art
   *  drawn edge to edge takes 254, its full width at that height. */
  artWidth?: number
  layout: 'spread' | 'centred'
  width: number // copy column width
  tracking: number
  gap?: number
  groups: Line[][]
}
// How far below the page's centre the content sits (Figma: its centre is ~7px below the page's).
const COPY_DROP = 7
// Px from one line's baseline to the top of the next line's capitals, in every mission's copy.
const LINE_GAP = 12
const serif = (text: string, size: 18 | 24 = 18): Line => ({ style: 'serif', text, size })
const display = (text: string): Line => ({ style: 'display', text })
const MISSIONS: Mission[] = [
  {
    art: operative,
    artHigh: operativeAccessible,
    artWidth: 254, // the wrist runs to the edge: shown whole
    layout: 'spread',
    width: 274,
    tracking: 0.6,
    // The serif at 24, as the other two pages'.
    groups: [[serif('A known', 24), display('OPERATIVE'), serif('has taken a keen', 24), serif('interest in you.', 24)]],
  },
  {
    art: charm,
    artHigh: charmAccessible,
    artWidth: 254, // the two hands run edge to edge: shown whole
    layout: 'spread',
    width: 274,
    tracking: 0.48,
    groups: [
      [display('CHARM,'), display('MANIPULATE,'), display('OUTMANEUVER')], // Figma has the typo "OUTMANUEVER"
      [serif('them.', 24)],
    ],
  },
  {
    art: conversation,
    artHigh: conversationAccessible,
    artWidth: 254, // the drawing runs edge to edge: shown whole
    layout: 'spread',
    width: 310,
    tracking: 0.6,
    groups: [[display('CONVERSATION'), serif('is your greatest', 24), serif('weapon.', 24)]],
  },
]

// CTA colour states (Figma variables).
const CTA = {
  muted: {
    backgroundColor: '#1b1b1b', // Black Tape
    borderColor: '#1b1b1b',
    color: '#d70c3e', // Commie Red
    boxShadow: '0 8px 24px -6px rgba(0,0,0,0.6)',
  },
  live: {
    backgroundColor: '#d70c3e', // Commie Red
    borderColor: '#d70c3e',
    color: '#f0e1d4', // Case File Beige
    boxShadow: '0 8px 24px -6px rgba(0,0,0,0)', // no glow
  },
  // High contrast: Case File Beige, label in Black Tape.
  liveHigh: {
    backgroundColor: '#f0e1d4',
    borderColor: '#f0e1d4',
    color: '#1b1b1b',
    boxShadow: '0 8px 24px -6px rgba(0,0,0,0)',
  },
}
type LeafDef =
  | { kind: 'cover' }
  | { kind: 'filler'; art: string }
  | { kind: 'mission'; index: number }

export function Booklet({ onAccept }: { onAccept?: () => void }) {
  return <BookletScene onAccept={onAccept} />
}

function BookletScene({ onAccept }: { onAccept?: () => void }) {
  const { open: openMenu } = useMenu()
  // Camera
  const camS = useMotionValue(CLOSED.s)
  const camY = useMotionValue(CLOSED.y)
  const tilt = useMotionValue(SCENE.tilt)
  const turn = useMotionValue(SCENE.turn)
  // Booklet on the table
  const groupX = useMotionValue(-COVER_W / 2) // spine position: centres the closed cover, then the open page
  const groupZ = useMotionValue(700) // height above the table, for the drop
  const spin = useMotionValue(-9) // slightly askew as it falls…
  const tip = useMotionValue(12) // …and tipped, so one edge lands first
  const sceneOpacity = useMotionValue(0)

  const [landed, setLanded] = useState(false) // the closed book has dropped onto the desk
  const liveRed = useLiveRed() // the CTA's red label (Case File Beige in high contrast)
  const { high } = useContrast()
  const blinds = useBlinds(landed)
  const [revealed, setRevealed] = useState(false) // camera has arrived on page 1
  const [interactive, setInteractive] = useState(false) // swiping allowed
  const [active, setActive] = useState(0) // mission page currently showing
  const [seen, setSeen] = useState(0) // furthest mission page shown (its text stays revealed)

  // A dog-eared corner on the first two mission pages that lifts now and then, enticing a swipe.
  // It appears once swiping is enabled (on page 2, once it's showing) and tucks away while a
  // page is being dragged; once a page has been swiped on from, its curl is gone for good.
  const [swipedFrom, setSwipedFrom] = useState(-1) // furthest page a forward swipe started on
  const [dragging, setDragging] = useState(false)
  const curl = useMotionValue(0)
  const showCurl = interactive && !dragging && active < CURL_PAGES && active > swipedFrom
  useEffect(() => {
    if (!showCurl) {
      const out = animate(curl, 0, { duration: 0.2, ease: 'easeIn' })
      return () => out.stop()
    }
    let stopped = false
    let current: ReturnType<typeof animate> | undefined
    const play = async (run: ReturnType<typeof animate>) => {
      current = run
      await run
    }
    ;(async () => {
      await new Promise((r) => setTimeout(r, CURL.after * 1000))
      if (stopped) return
      await play(animate(curl, CURL.rest, { type: 'spring', stiffness: 220, damping: 16 }))
      while (!stopped) {
        await new Promise((r) => setTimeout(r, CURL.every * 1000))
        if (stopped) return
        // Peel up a little further, hold for a breath, settle back down.
        await play(
          animate(curl, [CURL.rest, CURL.peek, CURL.peek, CURL.rest], {
            duration: 1.1,
            times: [0, 0.32, 0.45, 1],
            ease: ['easeOut', 'linear', 'easeInOut'],
          }),
        )
      }
    })()
    return () => {
      stopped = true
      current?.stop()
    }
  }, [showCurl, active]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaves from the top of the stack down: cover, fillers, then every mission page but the
  // last. The last mission page is the base of the right-hand stack and never turns.
  const defs = useMemo<LeafDef[]>(
    () => [
      { kind: 'cover' },
      // The pages riffled past on the way in: an illustration over lorem ipsum (see RifflePage).
      ...Array.from({ length: SCENE.fillers }, (_, i) => ({
        kind: 'filler' as const,
        art: RIFFLE_ART[i % RIFFLE_ART.length],
      })),
      ...MISSIONS.map((_, index) => ({ kind: 'mission' as const, index })),
    ],
    [],
  )
  const leafCount = defs.length
  const leaves = useLeafStates(leafCount)
  const firstMissionLeaf = 1 + SCENE.fillers
  const missionLeaf = (page: number) => leaves[firstMissionLeaf + page]
  const gutterVisibility = useTransform(leaves[0].progress, (p) => (p > 0.5 ? 'visible' : 'hidden'))
  const baseVisibility = useTransform(leaves[leafCount - 1].progress, (p) => (p > 0 ? 'visible' : 'hidden'))

  useEffect(() => {
    let cancelled = false
    const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000))

    const run = async () => {
      await Promise.all([document.fonts.ready, decode(cover), decode(paper), decode(lipstick), decode(cheers), ...MISSIONS.map((m) => decode(m.art)), ...MISSIONS.flatMap((m) => (m.artHigh ? [decode(m.artHigh)] : []))])
      if (cancelled) return

      // 1. Falls straight down from above, slightly askew; one edge hits the desk first,
      //    it bounces and settles flat into the "Booklet 1" framing.
      animate(sceneOpacity, 1, { duration: 0.12 })
      animate(spin, [-9, -2, 0], { duration: FALL * 0.9, times: [0, 0.55, 1], ease: 'easeOut' })
      animate(tip, [12, 0, -3, 0], { duration: FALL * 0.95, times: [0, 0.5, 0.7, 1], ease: 'easeOut' })
      await animate(groupZ, [700, 0, 26, 0, 6, 0], {
        duration: FALL,
        times: [0, 0.46, 0.62, 0.77, 0.89, 1],
        ease: ['easeIn', 'easeOut', 'easeIn', 'easeOut', 'easeIn'],
      })
      if (cancelled) return
      setLanded(true) // the light comes in: the blind shadows recede off the cover

      // 2. A beat to read the cover.
      await wait(COVER_BEAT)
      if (cancelled) return

      // 3. One continuous opening to the first mission page: the filler pages start lifting
      //    while the cover is still turning (each trailing the one above, so none overtakes
      //    it), and the camera pushes in to the mockup's open-page framing as they turn.
      // The opening always lasts the same time (last page lands at OPEN.end), however many
      // filler pages there are: fewer pages are spread out and turn a little slower.
      const OPEN = { cover: 0.85, firstPage: 0.28, page: 0.62, end: 1.18 }
      const stagger = SCENE.fillers > 1 ? (OPEN.end - OPEN.firstPage - OPEN.page) / (SCENE.fillers - 1) : 0
      const lastPageEnds = OPEN.end
      const push = { duration: Math.max(1.3, lastPageEnds + 0.25), ease, delay: 0.15 }
      // Page 1's text starts un-redacting halfway between the last page landing and the
      // camera fully settling (the camera's slow ease-out tail would otherwise hold it up).
      const pushEnds = push.delay + push.duration
      const revealAt = OPEN.end + (pushEnds - OPEN.end) * 0.375 // tuned: bars lift ~0.25s after the last page lands (was ~0.5s)
      wait(revealAt).then(() => {
        if (!cancelled) setRevealed(true)
      })
      await Promise.all([
        turnLeaf(leaves[0], 1, OPEN.cover, 6), // card cover: stiffer bend
        ...leaves
          .slice(1, firstMissionLeaf)
          .map((leaf, i) =>
            wait(OPEN.firstPage + i * stagger).then(() => turnLeaf(leaf, 1, OPEN.page, 22)), // thin pages: floppy
          ),
        animate(groupX, -PAGE_W / 2, push),
        animate(camS, PAGE.s, push),
        animate(camY, PAGE.y, push),
        animate(tilt, SCENE.level ? 0 : SCENE.tilt, push),
        animate(turn, PAGE.turn + SCENE.turn, push),
      ])
      if (cancelled) return

      // 4. Page 1 is un-redacting (see revealAt); the pagination appears and swiping is enabled.
      await wait(0.9)
      if (!cancelled) setInteractive(true)
    }
    run()
    return () => {
      cancelled = true
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Swiping between mission pages ----
  const drag = useRef<{ leaf: LeafState; dir: 1 | -1 } | null>(null)
  const busy = useRef(false)

  const onPan = (_: unknown, info: PanInfo) => {
    if (!interactive || busy.current) return
    const dx = info.offset.x
    if (!drag.current) {
      if (Math.abs(dx) < 6) return
      // Drag left → turn the current page forward. Drag right → bring the previous one back.
      if (dx < 0 && active < MISSIONS.length - 1) {
        drag.current = { leaf: missionLeaf(active), dir: 1 }
        setSwipedFrom((p) => Math.max(p, active)) // this page's curl has done its job
      }
      else if (dx > 0 && active > 0) drag.current = { leaf: missionLeaf(active - 1), dir: -1 }
      else return
      setDragging(true)
    }
    const { leaf, dir } = drag.current
    const amount = Math.max(0, (dir === 1 ? -dx : dx) / SWIPE.distance)
    const lift = Math.min(SWIPE.maxLift, amount)
    leaf.progress.set(dir === 1 ? lift : 1 - lift)
  }

  const onPanEnd = async (_: unknown, info: PanInfo) => {
    const current = drag.current
    drag.current = null
    if (!current) return
    setDragging(false)
    const { leaf, dir } = current
    const amount = (dir === 1 ? -info.offset.x : info.offset.x) / SWIPE.distance
    const flicked = dir === 1 ? info.velocity.x < -SWIPE.flick : info.velocity.x > SWIPE.flick
    busy.current = true
    if (amount > SWIPE.commit || flicked) {
      // Commit: finish the turn; the newly shown page starts un-redacting part-way through it.
      const turning = turnLeaf(leaf, dir === 1 ? 1 : 0, SWIPE.turn, SWIPE.bend)
      await new Promise((r) => setTimeout(r, SWIPE.turn * 400)) // tuned: bars lift ~0.25s after release (was ~0.5s)
      const next = active + dir
      setActive(next)
      setSeen((s) => Math.max(s, next))
      await turning
    } else {
      // Not far enough: the page drops back where it was.
      await animate(leaf.progress, dir === 1 ? 0 : 1, { type: 'spring', stiffness: 320, damping: 24 })
    }
    busy.current = false
  }

  const camera = useMotionTemplate`translate3d(0px, ${camY}px, 0) scale(${camS}) rotateX(${tilt}deg) rotateZ(${turn}deg)`

  // The page block's edges only show when the booklet is tipped or the table is tilted; seen
  // flat-on they'd be edge-on hairlines with a square corner poking past the rounded cover.
  const edgesVisibility = useTransform([tip, tilt], ([a, b]: number[]): string =>
    Math.abs(a) > 0.5 || Math.abs(b) > 0.5 ? 'visible' : 'hidden',
  )

  const [accepting, setAccepting] = useState(false)
  const accept = async () => {
    if (accepting) return
    // iOS only grants tilt access from inside a tap, so ask now (the foil's lighting uses it).
    void requestMotionAccess()
    setAccepting(true)
    busy.current = true
    // Turn every remaining mission page (just the last, if you're on it), revealing the tactic page.
    const remaining = MISSIONS.map((_, i) => i).filter((i) => i >= active)
    await Promise.all(
      remaining.map((page, n) =>
        new Promise((r) => setTimeout(r, n * ACCEPT.stagger * 1000)).then(() => turnLeaf(missionLeaf(page), 1, ACCEPT.turn, SWIPE.bend)),
      ),
    )
    // A brief beat for the landing wobble, then the foil screen takes over from this exact frame
    // (halved, with the turn, so the foil pack falls sooner after the tap).
    await new Promise((r) => setTimeout(r, ACCEPT.pause * 1000))
    onAccept?.()
  }

  const pageStart = (index: number) => revealed && seen >= index
  const onLastPage = active === MISSIONS.length - 1

  return (
    <main className="relative h-full w-full overflow-hidden bg-black-tape select-none">
      {/* 3D stage: table + booklet. The whole screen is the swipe area. */}
      <motion.div
        className="absolute inset-0"
        style={{ touchAction: 'none' }}
        onPan={onPan}
        onPanEnd={onPanEnd}
      >
        <Stage opacity={sceneOpacity} camera={camera}>
          {/* The blind shadows on the desk, under the book. */}
          <DeskBlinds {...blinds} />
          {/* The booklet. Origin = the spine. */}
          <motion.div
            className="absolute"
            style={{ left: 0, top: 0, x: groupX, z: groupZ, rotateZ: spin, rotateX: tip, transformStyle: 'preserve-3d' }}
          >
            <PageEdges thickness={(leafCount + 1) * LEAF_GAP} visibility={edgesVisibility} />

            {/* Paper under the spine, so no hairline of table shows where the left and right
                pages meet. Only once the cover is open (it would stick out past the closed book). */}
            <motion.div className="absolute" style={{ left: 0, top: 0, visibility: gutterVisibility }}>
              <SpineGutter />
            </motion.div>

            {/* The tactic page: the base of the right-hand stack, revealed when Accept mission
                turns the last mission page. Its line stays redacted here; the foil screen takes
                over from this exact frame. Hidden until the leaf
                above it starts to lift, so it can't flicker through the stack. */}
            <motion.div className="absolute" style={{ left: 0, top: -PAGE_H / 2, visibility: baseVisibility }}>
              <Paper side="right">
                <TacticHeading>
                  {/* Under its marker bars here: it's revealed on the foil screen once the pack
                      has landed. */}
                  <Redact as="p" start={false} ignoreView>
                    {TACTIC_INSTRUCTION}
                  </Redact>
                </TacticHeading>
                <PackMarker />
              </Paper>
            </motion.div>

            {/* The blind's shadow on the closed cover: one layer just above it (drawn inside the
                cover's bending strips it would be blurred per strip, with seams). It's gone before
                the cover opens. */}
            <div
              className="pointer-events-none absolute"
              style={{ left: 0, top: -COVER_H / 2, transform: `translateZ(${leafCount * LEAF_GAP + 0.4}px)` }}
            >
              <CoverBlinds {...blinds} />
            </div>

            {/* Leaves, bottom of the stack first; the cover is on top. */}
            {defs
              .map((def, i) => ({ def, i }))
              .reverse()
              .map(({ def, i }) => (
                <Leaf
                  key={i}
                  progress={leaves[i].progress}
                  flop={leaves[i].flop}
                  bend={def.kind === 'cover' ? 6 : def.kind === 'filler' ? 22 : SWIPE.bend}
                  zRight={(leafCount - i) * LEAF_GAP}
                  zLeft={(i + 1) * LEAF_GAP}
                  above={leaves[i - 1]?.progress}
                  below={leaves[i + 1]}
                  overhang={def.kind === 'cover' ? OVERHANG : 0}
                  front={
                    def.kind === 'cover' ? (
                      <CoverFront />
                    ) : def.kind === 'filler' ? (
                      <Paper side="right">
                        <RifflePage art={def.art} />
                      </Paper>
                    ) : (
                      <Paper side="right">
                        <MissionPage
                          mission={MISSIONS[def.index]}
                          start={pageStart(def.index)}
                          curl={def.index === active && def.index < CURL_PAGES ? curl : undefined}
                        />
                      </Paper>
                    )
                  }
                  back={
                    def.kind === 'cover' ? (
                      <CoverInside />
                    ) : (
                      // Mission pages are printed on one side only, so every page turned shows a plain back.
                      <Paper side="left" />
                    )
                  }
                />
              ))}
          </motion.div>
        </Stage>
        {/* Venetian-blind shadows over the closed book, receding as the light comes in. */}
      </motion.div>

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

      {/* Pagination (1135:9530) + CTA (1135:9623), positioned as in Figma. The CTA's space is
          always reserved, so the dots never move when it appears. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-[37px] px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
      <motion.div
        className="flex justify-center"
        initial={{ opacity: 0, y: 12 }}
        animate={accepting ? { opacity: 0, y: 12 } : revealed ? { opacity: 1, y: 0 } : undefined}
        transition={accepting ? { duration: 0.25 } : { duration: 0.5, ease, delay: 0.7 }}
        role="tablist"
        aria-label="Mission pages"
      >
        <div className="flex gap-[12px]">
          {MISSIONS.map((_, i) => (
            <motion.span
              key={i}
              role="tab"
              aria-selected={i === active}
              className="hc-beige h-[8px] rounded-full bg-commie-red"
              initial={false}
              animate={{ width: i === active ? 30 : 8, opacity: i === active ? 1 : 0.85 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            />
          ))}
        </div>
      </motion.div>

      {/* Accept mission. Rises in with the dots once page 1 is revealed. Always tappable:
          on pages 1–2 it's de-emphasised (Black Tape, Commie Red text); on the last page it
          fades up to the Figma CTA (1135:9623: Commie Red, Case File Beige text) once that
          page's text has been revealed, and fades back down if you swipe back. */}
      <motion.div
        className={`h-[77px] w-full max-w-[354px] ${accepting ? 'pointer-events-none' : 'pointer-events-auto'}`}
        initial={{ opacity: 0, y: 18 }}
        animate={accepting ? { opacity: 0, y: 18 } : revealed ? { opacity: 1, y: 0 } : undefined}
        transition={accepting ? { duration: 0.3 } : { duration: 0.5, ease, delay: 0.8 }}
      >
        <motion.button
          type="button"
          className="flex h-[77px] w-full cursor-pointer items-center justify-center gap-[8.77px] rounded-full border-3 font-display text-[20px] uppercase"
          initial={false}
          animate={onLastPage ? (high ? CTA.liveHigh : CTA.live) : { ...CTA.muted, color: liveRed }}
          transition={onLastPage ? { duration: 0.6, ease: 'easeOut', delay: 0.55 } : { duration: 0.3, ease: 'easeOut' }}
          whileTap={{ scale: 0.96 }}
          onClick={accept}
        >
          <span className="cta-label trim-cap leading-none">Accept mission</span>
        </motion.button>
      </motion.div>
      </div>
    </main>
  )
}

/** Turns a leaf to `to` (1 = onto the left, 0 = back onto the right), then the landing wobble. */
/** The mission illustrations' size, as a share of their Figma size. */
const ART_SCALE = 0.85 * 0.85 // 85%, then 85% again (user, 2026-12-12)

/** Mission page layout (1121:9163 / 1135:9538 / 1135:9578): illustration + copy, redacted until the page is first shown. */
function MissionPage({ mission, start, curl }: { mission: Mission; start: boolean; curl?: MotionValue<number> }) {
  // Lines un-redact top to bottom, one after another.
  let order = 0
  const spread = mission.layout === 'spread'
  const { high } = useContrast()
  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ paddingTop: COPY_DROP * 2 }}>
      <div
        className={`flex w-[274px] flex-col items-center ${spread ? 'justify-between' : 'justify-center gap-[30px]'}`}
        style={{ height: spread ? 514 : 566 }}
      >
        {/* 212 × 339 window on the illustration (cropped at the sides, as in Figma). */}
        {/* Drawn smaller (ART_SCALE), centred in its original 339px band so the copy stays put. */}
        <div className="flex h-[339px] shrink-0 items-center justify-center">
          <img
            src={(high && mission.artHigh) || mission.art}
            alt=""
            draggable={false}
            className="shrink-0 object-cover select-none"
            style={{ width: (mission.artWidth ?? 212) * ART_SCALE, height: 339 * ART_SCALE }}
          />
        </div>
        <div className="flex flex-col items-center gap-[30px] text-center text-commie-red">
          <div className="flex flex-col items-center" style={{ width: mission.width, gap: mission.gap ?? LINE_GAP, letterSpacing: mission.tracking }}>
            {mission.groups.map((group, g) => (
              <div key={g} className="flex flex-col items-center" style={{ gap: LINE_GAP }}>
                {group.map((line, l) => (
                  <Redact
                    key={l}
                    as="p"
                    className={`trim-cap ${
                      line.style === 'display'
                        ? 'font-dreamboat text-[24px] leading-[1.3]'
                        : `font-serif leading-[1.3] font-semibold ${line.size === 24 ? 'text-[24px]' : 'text-[18px]'}`
                    }`}
                    start={start}
                    delay={order++ * 0.12}
                    stagger={0.16}
                    ignoreView
                  >
                    {line.text}
                  </Redact>
                ))}
              </div>
            ))}
          </div>
          {/* Printed plainly: never redacted. */}
          <p className="w-[213px] font-display text-[6px] leading-[1.3] tracking-[0.12px] uppercase">Burn after reading</p>
        </div>
      </div>
      {curl && <PageCurl size={curl} />}
    </div>
  )
}

/** Perspective stage + camera. Children are laid out on the table plane, origin at centre. */
function Stage({
  opacity,
  camera,
  children,
}: {
  opacity: MotionValue<number>
  camera: MotionValue<string>
  children: ReactNode
}) {
  return (
    <motion.div className="absolute inset-0" style={{ opacity, perspective: SCENE.lens, perspectiveOrigin: '50% 50%' }}>
      <motion.div
        className="absolute top-1/2 left-1/2 will-change-transform"
        style={{ transform: camera, transformStyle: 'preserve-3d' }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

/** Visible thickness of the page block along the outer and bottom edges. */
// Kept clear of the cover's rounded corners (~38px at page size) so no edge pokes past the curve.
const EDGE_INSET = 40
function PageEdges({ thickness, visibility }: { thickness: number; visibility: MotionValue<string> }) {
  const stripes = 'repeating-linear-gradient(90deg, #efe4da 0px, #efe4da 0.6px, #cdbfb3 0.8px)'
  return (
    <>
      <motion.div
        className="absolute"
        style={{
          visibility,
          left: PAGE_W - 1,
          top: -PAGE_H / 2 + EDGE_INSET,
          width: thickness,
          height: PAGE_H - EDGE_INSET * 2,
          background: stripes,
          transformOrigin: '0 50%',
          transform: 'rotateY(-90deg)',
        }}
      />
      <motion.div
        className="absolute"
        style={{
          visibility,
          left: 0,
          top: PAGE_H / 2 - 1,
          width: PAGE_W - EDGE_INSET,
          height: thickness,
          background: stripes.replace('90deg', '0deg'),
          transformOrigin: '50% 0',
          transform: 'rotateX(90deg)',
        }}
      />
    </>
  )
}

function useLeafStates(count: number): LeafState[] {
  // Motion values are created once per mount (count never changes during a run).
  return useMemo(
    () => Array.from({ length: count }, () => ({ progress: motionValue(0), flop: motionValue(0) })),
    [count],
  )
}

function decode(src: string) {
  const img = new Image()
  img.src = src
  return img.decode().catch(() => undefined)
}
