import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { AskCard, AskInstruction } from '../components/ask/AskCard.tsx'
import { ROUND_START, RoundStart } from '../components/ask/RoundStart.tsx'
import { RoundStatus } from '../components/ask/RoundStatus.tsx'
import { PutAwayButton, RaisedTacticIntro, TuckedTactic } from '../components/foil/TacticRaise.tsx'
import { MenuIcon } from '../components/Icons.tsx'
import { useMenu } from '../components/menu/Menu.tsx'
import { useLiveRed } from '../components/contrast.tsx'

/**
 * Round 2, roles reversed (Figma "Player 2 (Answer)", 97:9404): this time the player answers.
 *
 * Continue on the assessment brings it in: the red "Answer time / Round two" screen is scribbled on
 * over the dark table, then rewinds as the Answer card (LIE) is dealt in, exactly as round 1's
 * question card is. The player's tactic card (still The Charmer, from round 1) slides back up
 * into its tucked spot at the bottom, where a tap raises it as before, and the round pill reads
 * "Round 2 of 5".
 *
 * Tap when complete → "Awaiting rival action." (the rival assessing the answer), as round 1. What
 * follows isn't designed yet, so there's no "pst…click here" to move on here.
 */
export function Answer() {
  const { open: openMenu } = useMenu()
  const liveRed = useLiveRed()
  const [stage, setStage] = useState<'round' | 'answer'>('round')
  const [landed, setLanded] = useState(false) // the Answer card is down
  const [waiting, setWaiting] = useState(false)
  const [raised, setRaised] = useState(false)
  const [opens, setOpens] = useState(0)

  useEffect(() => {
    const t = setTimeout(() => setStage('answer'), ROUND_START.hold * 1000)
    return () => clearTimeout(t)
  }, [])

  return (
    <main aria-label="Round two" className="relative h-full w-full overflow-clip bg-[#131212] select-none">
      <AskCard
        variant="answer"
        demo={false}
        drop={stage === 'answer'}
        // Falls as the last of the red round-start scribble un-draws.
        delay={ROUND_START.exit - 0.1}
        lowered={raised}
        onLanded={() => setLanded(true)}
        onFlip={setWaiting}
      />
      <AskInstruction show={landed && !raised && !waiting}>
        Don’t forget to employ your tactic in your deceit.
      </AskInstruction>
      <AskInstruction show={waiting}>Hold tight, we’re just waiting for your rival to complete an action.</AskInstruction>

      <TuckedTactic
        show={landed}
        raised={raised}
        away={waiting}
        onRaise={() => {
          if (waiting) return
          setOpens((n) => n + 1)
          setRaised(true)
        }}
      />
      <RaisedTacticIntro raised={raised} opens={opens} />
      <PutAwayButton raised={raised} onClose={() => setRaised(false)} />

      <AnimatePresence>{stage === 'round' && <RoundStart key="round" round="Two" eyebrow="Answer time" />}</AnimatePresence>
      <RoundStatus show={landed && !raised} round={2} />

      {/* Menu (129:235) */}
      <motion.nav
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-end px-6 pt-[max(24px,env(safe-area-inset-top))]"
        // Steps aside while the tactic card is raised (159:598 has no menu).
        animate={{ opacity: raised ? 0 : 1, visibility: raised ? 'hidden' : 'visible' }}
        transition={{ duration: 0.3, delay: raised ? 0 : 0.25 }}
      >
        <motion.button
          type="button"
          aria-label="Open menu"
          onClick={openMenu}
          whileTap={{ scale: 0.9 }}
          className="pointer-events-auto flex size-[52px] cursor-pointer items-center justify-center rounded-full"
          // Black Tape while it sits on the red round-start screen (as round 1).
          initial={false}
          animate={{ color: stage === 'round' ? '#1b1b1b' : liveRed }}
          transition={{ duration: 0.15, delay: stage === 'round' ? 0.25 : ROUND_START.exit - 0.12 }}
        >
          <MenuIcon />
        </motion.button>
      </motion.nav>
    </main>
  )
}
