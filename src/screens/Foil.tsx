import {
  AnimatePresence,
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useTransform,
} from "motion/react";
import { useState } from "react";
import { CoverFront, Paper, SpineGutter } from "../components/booklet/Pages.tsx";
import { Leaf } from "../components/booklet/Leaf.tsx";
import { COVER_H, COVER_W, OVERHANG, PAGE_H, PAGE_W } from "../components/booklet/settings.ts";
import { FoilPack } from "../components/foil/FoilPack.tsx";
import { MenuIcon } from "../components/Icons.tsx";
import { useMenu } from "../components/menu/Menu.tsx";
import { Redact } from "../components/Redact.tsx";
import {
  PackMarker,
  TACTIC_INSTRUCTION,
  TacticHeading,
} from "../components/foil/TacticPage.tsx";
import { AskCard, AskInstruction } from "../components/ask/AskCard.tsx";
import { RoundStatus } from "../components/ask/RoundStatus.tsx";
import { ROUND_START, RoundStart } from "../components/ask/RoundStart.tsx";

/**
 * Figma: "Agency Player 1" (869:83376) → torn state "Agency Player 2" (1135:10042).
 *
 * The handbook stays open in the same framing the booklet screen ends on (so moving here from
 * Accept mission reads as one continuous scene). The page shows "Your tactic:" with the
 * instruction ("Delicately swipe down…"), and the foil pack drops onto it. Once the pack is torn
 * open and the wrapper has slid away, the card settles at its resting size and the page turns
 * underneath it (the same card-stock page turn as the booklet) to the "Flip the card…" page.
 * Then the "I'm ready" button rises in.
 *
 * I'm ready → Figma "Player 1 (Ask)" (1299:2113): the card tucks down to peek in at the bottom
 * (gaining a "Your tactic:" tag), the handbook snaps shut (its left half folds over onto the
 * right, cover up) and whips off to the left, the Ask card is dealt onto the table, and the round
 * pill ("Round 1 of 5") slides in at the top left, opposite the menu.
 *
 * Tap when complete → "Player 1 (Desync)" (768:1966): the Ask card flips to "Awaiting rival action."
 * and holds for a moment (AskCard's WAIT; "Oops, I’m not done yet" flips it back), then is swept off to the assessment (Assess).
 */

// Same framing as the booklet's final camera: page centred, 48px above centre, ×1.02, turned 3°.
const FRAME = { scale: 1.02, y: -48, turn: 3 };
// The booklet's first framing ("Booklet 1"): closed cover 275 × 444, centred, upright. The camera
// pulls back to it while the book shuts, so the shut book sits exactly as it did when it landed.
const CLOSED_FRAME = { scale: 275 / COVER_W, y: 0, turn: 0 };
// The cover overhangs the pages on its outer edge only: this shift centres it on screen.
const CLOSED_X = (-OVERHANG / 2) * CLOSED_FRAME.scale;
const LENS = 1100; // same perspective as the booklet, so the page turn looks the same

const TURN = {
  after: 0.3, // s after the card is out before the page starts to turn
  duration: 0.85, // s: the page turn
  bend: 14, // floppiness (as a swiped booklet page)
  settleAfter: 0.25, // s after landing before the card can be flipped
};

// One thing at a time: card tucks away → book shuts and leaves → a beat → Ask card falls.
const CLOSE = {
  after: 0.8, // s: the tactic card's slide down (0.75s) has finished before the book moves
  duration: 0.5, // s: the left half folding over onto the right (a snap, not a turn)
  bend: 10,
  exit: 0.42, // s: the closed book whipping off to the left
  beat: 0.05, // s after the book has gone before the round-start screen is scribbled on
};

export function Foil() {
  const { open: openMenu } = useMenu();
  const [turned, setTurned] = useState(false); // page turned to "Flip the card…"; card interactive
  const [packLanded, setPackLanded] = useState(false); // foil pack has dropped and settled
  // Card showing its back: it's lifted toward the camera and the page behind dims (no blur).
  const [focused, setFocused] = useState(false);

  // The instruction page, as a leaf that can turn over (progress 0 → 1).
  const progress = useMotionValue(0);
  const flop = useMotionValue(0);

  // I'm ready: 'tactic' → 'closing' (book shuts and leaves, card tucks away) → 'ask'.
  // 'round': the red "Your turn / Round one" screen between the book leaving and the question.
  const [stage, setStage] = useState<"tactic" | "closing" | "round" | "ask">("tactic");
  const [landed, setLanded] = useState(false); // Ask card has landed → round pill
  const [waiting, setWaiting] = useState(false); // "Tap when complete": the card's over, "Awaiting rival action."
  const [leaving, setLeaving] = useState(false); // the rival's done: off to Assess
  // Tucked tactic card tapped: it slides back up over the Ask card (Figma 159:598) with its
  // intro text above and a close button below; the round pill and menu step aside.
  const [raised, setRaised] = useState(false);
  const [opens, setOpens] = useState(0); // a fresh text reveal each time it's raised
  // The book's left half as one leaf (the cover, inside up), so it can fold shut over the right.
  const shut = useMotionValue(1);
  const shutFlop = useMotionValue(0);
  const gutterVisibility = useTransform(shut, (p) => (p > 0.5 ? "visible" : "hidden"));
  // Shut: the cover has landed. From here the book is just the flat cover photo (as Figma's
  // "Booklet 1"), without the bendable cover's strip seams. The page underneath is hidden: the
  // cover is bigger than it, so it can't be seen anyway.
  const [closed, setClosed] = useState(false);
  const bookX = useMotionValue(0);
  // Camera on the book: starts at the open-page framing (FRAME).
  const camY = useMotionValue(FRAME.y);
  const camS = useMotionValue(FRAME.scale);
  const camTurn = useMotionValue(FRAME.turn);
  const camera = useMotionTemplate`translateY(${camY}px) scale(${camS}) rotate(${camTurn}deg)`;
  const lensOrigin = useMotionTemplate`50% calc(50% + ${camY}px)`;

  const ready = async () => {
    if (stage !== "tactic") return;
    setFocused(false);
    setStage("closing"); // the card slides down first
    await new Promise((r) => setTimeout(r, CLOSE.after * 1000));
    // The camera pulls back to the closed-book framing as the book shuts (as the booklet's
    // camera pushes in while it opens), finishing just after the cover lands.
    const pullBack = { duration: CLOSE.duration + 0.12, ease: [0.45, 0, 0.2, 1] as const };
    animate(camY, CLOSED_FRAME.y, pullBack);
    animate(camS, CLOSED_FRAME.scale, pullBack);
    animate(camTurn, CLOSED_FRAME.turn, pullBack);
    animate(bookX, CLOSED_X, { ...pullBack, duration: CLOSE.duration }); // done before the exit takes over
    await animate(shut, 0, {
      duration: CLOSE.duration,
      ease: [0.55, 0, 0.25, 1],
    });
    // Lands flat and stays flat: a board cover, it doesn't wobble.
    setClosed(true);
    await animate(bookX, -window.innerWidth - PAGE_W * 1.2, {
      duration: CLOSE.exit,
      ease: [0.55, 0, 0.85, 0.35],
    });
    await new Promise((r) => setTimeout(r, CLOSE.beat * 1000));
    // Round start: scribbled on, reveals, holds, then un-drawn as the question card falls.
    setStage("round");
    await new Promise((r) => setTimeout(r, ROUND_START.hold * 1000));
    setStage("ask");
  };

  const turnPage = async () => {
    await new Promise((r) => setTimeout(r, TURN.after * 1000));
    await animate(progress, 1, {
      duration: TURN.duration,
      ease: [0.45, 0.05, 0.3, 1],
    });
    // Lands and slaps flat (lifting the edge only, never dipping into the page below).
    animate(
      flop,
      [0, -TURN.bend * 0.55, -TURN.bend * 0.06, -TURN.bend * 0.2, 0],
      { duration: 0.46, ease: "easeOut" },
    );
    await new Promise((r) => setTimeout(r, TURN.settleAfter * 1000));
    setTurned(true);
  };

  return (
    <motion.main
      className="relative h-full w-full overflow-clip bg-black-tape select-none"
      // The Ask screen's table is a touch darker (Figma #131212), so the round pill's
      // Black Tape reads against it.
      animate={{ backgroundColor: stage === "tactic" ? "#1b1b1b" : "#131212" }}
      transition={{ duration: 0.6 }}
    >
      {/* The open handbook, on a 3D stage so its page can turn (and, on I'm ready, shut). */}
      <motion.div
        className="absolute inset-0"
        style={{
          perspective: LENS,
          perspectiveOrigin: lensOrigin,
          x: bookX,
        }}
      >
        <motion.div
          className="absolute top-1/2 left-1/2"
          style={{
            width: 0,
            height: 0,
            transform: camera,
            transformStyle: "preserve-3d",
          }}
        >
          {stage === "tactic" && (
            <div
              className="absolute"
              style={{ left: -PAGE_W - PAGE_W / 2, top: -PAGE_H / 2 }}
            >
              <Paper side="left" />
            </div>
          )}
          {/* Spine at the origin of this group, as in the booklet. */}
          <div
            className="absolute"
            style={{ left: -PAGE_W / 2, top: 0, transformStyle: "preserve-3d" }}
          >
            {/* Paper under the spine, so no hairline of table shows between the two halves (as the
                booklet). Gone once the cover is folding over (it would stick out past the shut book). */}
            <motion.div className="absolute" style={{ left: 0, top: 0, z: -0.5, visibility: gutterVisibility }}>
              <SpineGutter />
            </motion.div>
            {/* Underneath: the "Flip the card…" page (hidden once the book is shut: see `closed`). */}
            <div className="absolute" style={{ left: 0, top: -PAGE_H / 2, visibility: closed ? "hidden" : "visible" }}>
              <Paper side="right">
                <TacticHeading>
                  <p>Flip the card for inspiration, then</p>
                  <p>take a minute to get in character.</p>
                </TacticHeading>
              </Paper>
            </div>
            {/* On top: the instruction page, which turns over once the card is out. */}
            {stage === "tactic" ? (
              <Leaf
                progress={progress}
                flop={flop}
                bend={TURN.bend}
                zRight={1}
                zLeft={1}
                front={
                  <Paper side="right">
                    <TacticHeading>
                      {/* Held under its marker bars (as it arrives from the booklet) until the
                          foil pack has landed on the page, then revealed. */}
                      <Redact as="p" start={packLanded} delay={0.15} ignoreView>
                        {TACTIC_INSTRUCTION}
                      </Redact>
                    </TacticHeading>
                    {/* Gone once the pack has landed on it, so it isn't there when the pack is opened. */}
                    {!packLanded && <PackMarker />}
                  </Paper>
                }
                back={<Paper side="left" />}
              />
            ) : closed ? (
              // Shut: the flat cover photo, exactly where the folded leaf's cover lies.
              <div className="absolute" style={{ left: 0, top: -COVER_H / 2, transform: "translateZ(2px)" }}>
                <CoverFront />
              </div>
            ) : (
              // The whole left half (cover + turned pages), lying inside-up exactly as the left
              // page did, folds over onto the right: the book is shut, cover up.
              <Leaf
                progress={shut}
                flop={shutFlop}
                bend={CLOSE.bend}
                zRight={2}
                zLeft={1}
                overhang={OVERHANG}
                front={<CoverFront />}
                back={
                  // Just the page, where it lay: no rim of cover around it, which would pop into
                  // view beside the open page before the book starts to shut.
                  <div className="absolute" style={{ left: OVERHANG, top: OVERHANG }}>
                    <Paper side="left" />
                  </div>
                }
              />
            )}
          </div>
        </motion.div>
      </motion.div>

      {/* Scrim: while the card shows its back, the page behind dims so the card stands out. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "rgba(14, 10, 11, 0.5)" }}
        initial={{ opacity: 0 }}
        animate={{ opacity: focused ? 1 : 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
      />

      {/* The foil pack (it sets up its own 3D perspective, centred on itself). */}
      {/* Above the Ask card once that has landed, so the raised tactic card slides over it.
          Only the pack's own hit areas take taps, so the Ask card underneath stays tappable. */}
      <motion.div
        className={`pointer-events-none absolute inset-0 ${landed ? "z-10" : ""}`}
        // The stowed tactic card slips away as the question card is swept off.
        animate={{ opacity: leaving ? 0 : 1 }}
        transition={{ duration: 0.3 }}
      >
        <FoilPack
          onLanded={() => setPackLanded(true)}
          onTorn={turnPage}
          onFlip={setFocused}
          cardLocked={!turned}
          stowed={stage !== "tactic"}
          raised={raised}
          // Slides out as the Ask card flips over to wait, and back in if it's flipped back.
          away={waiting}
          onRaise={() => {
            if (!landed || waiting) return;
            setOpens((n) => n + 1);
            setRaised(true);
          }}
        />
      </motion.div>

      {/* Ask screen: the question card is dealt in, then the round pill. */}
      <AskCard
        drop={stage === "ask"}
        // Falls as the last of the red round-start scribble un-draws.
        delay={ROUND_START.exit - 0.1}
        lowered={raised}
        onLanded={() => setLanded(true)}
        // Then on to the other player's assessment (Assess), from the same dark table.
        onComplete={() => (location.hash = "assess")}
        onFlip={setWaiting}
        onSweep={() => setLeaving(true)}
      />
      <AskInstruction show={landed && !raised && !waiting}>
        Slip this question into the conversation. Don’t forget your tactic.
      </AskInstruction>
      <AskInstruction show={waiting && !leaving}>
        Hold tight, we’re just waiting for your rival to complete an action.
      </AskInstruction>

      <AnimatePresence>{stage === "round" && <RoundStart key="round" round="One" />}</AnimatePresence>
      <RoundStatus show={landed && !raised} round={1} />

      {/* Raised tactic card (159:598): intro text in the top band (Frame 88: y 42–206, centred),
          set as the Ask screen's "Slip this question…" (13px, centred, 260px wide), plain
          text (user, 2026-11-25); fades away when the card goes back down. */}
      <AnimatePresence>
        {raised && (
          <motion.div
            key={opens}
            className="pointer-events-none absolute inset-x-0 z-20 flex h-[164px] items-center justify-center px-6 top-[max(42px,env(safe-area-inset-top))]"
            // Plain text (no marker reveal): fades in as the card arrives, out as it leaves.
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.4, delay: 0.35 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
          >
            <p className="trim-cap w-[260px] text-center font-serif text-[13px] leading-[1.3] font-semibold text-balance text-case-file-beige">
              Use your tactics in conversation, when you’re drawing out intel, or even when things drift a little… deeper.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Close (746:4511): 50px Black Tape circle with a beige ×, 327px below the screen's centre
          (in step with the card). Sends the card back down. */}
      <AnimatePresence>
        {raised && (
          <motion.button
            type="button"
            aria-label="Put the tactic card away"
            className="absolute top-[calc(50%+327px)] left-[calc(50%-25px)] z-20 flex size-[50px] cursor-pointer items-center justify-center rounded-full bg-black-tape"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: { delay: 0.4, type: "spring", stiffness: 500, damping: 22 } }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.18 } }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setRaised(false)}
          >
            <span className="absolute h-[2px] w-[17px] rotate-45 bg-case-file-beige" />
            <span className="absolute h-[2px] w-[17px] -rotate-45 bg-case-file-beige" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* I'm ready: positioned as in Figma (1135:10029: x 24, 24px from the bottom), styled as the
          red CTA (Commie Red, Case File Beige text) rather than Figma's felt. Rises in once the
          page has turned and the card has settled. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        <motion.button
          type="button"
          className={`flex h-[77px] w-full max-w-[354px] cursor-pointer items-center justify-center rounded-full border-3 border-commie-red bg-commie-red font-display text-[20px] text-case-file-beige uppercase ${turned && stage === "tactic" ? "pointer-events-auto" : ""}`}
          initial={{ opacity: 0, y: 18 }}
          animate={
            stage !== "tactic"
              ? { opacity: 0, y: 24 }
              : turned
                ? { opacity: 1, y: 0 }
                : undefined
          }
          transition={
            stage !== "tactic"
              ? { duration: 0.25, ease: "easeIn" }
              : { duration: 0.5, ease: [0.22, 1, 0.36, 1], delay: 0.15 }
          }
          onClick={ready}
          whileTap={{ scale: 0.96 }}
        >
          <span className="cta-label trim-cap leading-none">I’m ready</span>
        </motion.button>
      </div>

      {/* Menu (129:235) */}
      <motion.nav
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end px-6 pt-[max(24px,env(safe-area-inset-top))]"
        // Steps aside while the tactic card is raised (159:598 has no menu).
        animate={{ opacity: raised ? 0 : 1, visibility: raised ? "hidden" : "visible" }}
        transition={{ duration: 0.3, delay: raised ? 0 : 0.25 }}
      >
        <motion.button
          type="button"
          aria-label="Open menu"
          onClick={openMenu}
          whileTap={{ scale: 0.9 }}
          className="pointer-events-auto flex size-[52px] cursor-pointer items-center justify-center rounded-full"
          // Black Tape while it sits on the red round-start screen (as in 1302:2559).
          initial={false}
          animate={{ color: stage === "round" ? "#1b1b1b" : "#d70c3e" }}
          // Turns as the first brush pass reaches the top-right, and back once the rewind has
          // lifted the red off the top (it rewinds bottom-up, so the top clears last).
          transition={{ duration: 0.15, delay: stage === "round" ? 0.25 : ROUND_START.exit - 0.12 }}
        >
          <MenuIcon />
        </motion.button>
      </motion.nav>
    </motion.main>
  );
}
