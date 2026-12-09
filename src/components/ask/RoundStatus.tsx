import { motion } from 'motion/react'

/**
 * The round, in the top bar opposite the menu button: a Black Tape pill ("Round 1 of 5"). It
 * stays up from the moment the question lands and carries on to the next screens, and reads on
 * both the dark table and the book's paper.
 */

const ROUNDS = 5
/** Where the top bar (the menu button's row) ends, from the top of the screen. */
export const TOP_BAR = '(max(24px, env(safe-area-inset-top)) + 52px)'

export function RoundStatus({
  show = true,
  round,
  instant = false,
}: {
  show?: boolean
  round: number
  /** Already introduced (a later screen): up from the start, no entrance. */
  instant?: boolean
}) {
  return (
    <motion.div
      className="pointer-events-none absolute top-0 left-0 z-20 pt-[max(24px,env(safe-area-inset-top))] pl-6"
      initial={instant ? false : { opacity: 0, x: -12 }}
      animate={show ? { opacity: 1, x: 0 } : { opacity: 0, x: -12 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      aria-hidden={!show}
    >
      {/* As tall as the menu button, so the pill is level with it. */}
      <div className="flex h-[52px] items-center">
        <p className="flex h-[36px] items-center rounded-full bg-black-tape px-[16px] font-display text-[12px] whitespace-nowrap text-commie-red uppercase">
          <span className="cta-label trim-cap leading-none">
            Round {round} of {ROUNDS}
          </span>
        </p>
      </div>
    </motion.div>
  )
}
