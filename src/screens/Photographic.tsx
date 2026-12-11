import { motion, type Variants } from 'motion/react'
import introBackground from '../assets/intro-background.jpg'
import { Grain } from '../components/Grain.tsx'
import { Wordmark } from '../components/Wordmark.tsx'
import { Redact } from '../components/Redact.tsx'
import { PillButton } from '../components/PillButton.tsx'
import { GlobeIcon, MenuIcon } from '../components/Icons.tsx'
import { useMenu } from '../components/menu/Menu.tsx'

/**
 * Figma: Honeypot Design Direction → "Photographic" (node 1205:2387), 402 × 892.
 * Layout: column, space-between, 24px vertical padding.
 *   Menu (top) · title lockup (centre) · intro copy + actions (bottom)
 */

const ease = [0.22, 1, 0.36, 1] as const

// Timeline (seconds). Background shows at once and settles with a slight push-in; the marker bars lift:
//   1. "A dating game." (right → left), then a beat later "For spies." (left → right, so the
//      two lines open in opposite directions). The HONEYPOT logo is static, no marker.
//   2. body copy, after a short pause
// Once every line is revealed, the CTAs rise into place (they are never redacted).
const T = {
  dating: 0.5,
  spies: 0.62,
  copy: 1.05,
  copyLines: 0.16, // pause between each line of the body copy
  ctas: 1.7, // after the last body line (1.05 + 2 × 0.16 + 0.26 ≈ 1.63)
}

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: (delay: number) => ({ opacity: 1, y: 0, transition: { duration: 0.5, ease, delay } }),
}

/**
 * `play`: run the intro. While false (e.g. while the splash scribble is uncovering this screen)
 * everything holds on its opening frame; the timeline above counts from when it turns true.
 */
export function Photographic({ onStart, play = true }: { onStart?: () => void; play?: boolean }) {
  const { open: openMenu } = useMenu()
  return (
    <main className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden bg-black-tape pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      {/* Background (1205:2388). The blur is baked into the image. Shown from the first frame
          (no fade); it settles from slightly enlarged, then stays still. Its grain is a separate
          layer that never moves or scales (see Grain). */}
      <motion.img
        src={introBackground}
        alt=""
        aria-hidden
        decoding="async"
        fetchPriority="high"
        // Raised (taller than the screen, top above it) so the lips sit level with the HONEYPOT logo.
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[calc(100%+165px)] w-full object-cover"
        initial={{ scale: 1.12 }}
        animate={play ? { scale: 1 } : undefined}
        transition={{ duration: 2.6, ease }}
      />
      {/* Scrim: Black Tape at 66%, multiplied, over the photo, so the type reads; still, under the grain. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black-tape/66 mix-blend-multiply" />
      <Grain />

      {/* Menu (129:235) */}
      <motion.nav
        className="relative z-10 flex w-full flex-col items-end justify-center px-6 pb-6"
        variants={fadeUp}
        initial="hidden"
        animate={play ? 'show' : 'hidden'}
        custom={T.copy}
      >
        <motion.button
          type="button"
          aria-label="Open menu"
          onClick={openMenu}
          whileTap={{ scale: 0.9 }}
          className="flex size-[52px] cursor-pointer items-center justify-center rounded-full text-commie-red focus-visible:outline-2 focus-visible:outline-commie-red"
        >
          <MenuIcon />
        </motion.button>
      </motion.nav>

      {/* Title lockup (1205:2390) — gap 10 */}
      <div className="relative z-10 flex w-full flex-col items-center gap-[10px]">
        <Redact
          as="p"
          className="trim-cap font-display text-[20px] leading-none whitespace-nowrap uppercase"
          delay={T.dating}
          start={play}
        >
          A dating game.
        </Redact>
        <h1 className="w-full">
          <Wordmark />
        </h1>
        <Redact
          as="p"
          className="trim-cap font-display text-[20px] leading-none whitespace-nowrap uppercase"
          delay={T.spies}
          start={play}
          direction="ltr"
        >
          For spies.
        </Redact>
      </div>

      {/* Intro + actions (1205:2402) — gap 42, px 24 */}
      <div className="relative z-10 flex w-full flex-col items-center gap-[42px] px-6">
        <Redact
          as="p"
          className="trim-cap w-[278px] text-center font-serif text-[22px] leading-[1.2] font-semibold"
          delay={T.copy}
          start={play}
          stagger={T.copyLines}
        >
          A two-player storytelling and strategy game built for dates.
        </Redact>

        {/* Buttons (1205:2405) — 77px tall, 18px apart */}
        <div className="flex w-full max-w-[354px] flex-col gap-[18px]">
          <motion.div variants={fadeUp} initial="hidden" animate={play ? 'show' : 'hidden'} custom={T.ctas}>
            <PillButton variant="outline" onClick={onStart}>
              <GlobeIcon />
              <span className="cta-label trim-cap leading-none">Host a game</span>
            </PillButton>
          </motion.div>
          <motion.div variants={fadeUp} initial="hidden" animate={play ? 'show' : 'hidden'} custom={T.ctas + 0.08}>
            <PillButton variant="solid" onClick={onStart}>
              <span className="cta-label trim-cap leading-none">Join a game</span>
            </PillButton>
          </motion.div>
        </div>
      </div>
    </main>
  )
}
