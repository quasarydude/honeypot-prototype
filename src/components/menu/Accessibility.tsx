import { motion } from 'motion/react'
import { CloseIcon } from '../Icons.tsx'
import { Redact } from '../Redact.tsx'
import { LIVE, useContrast } from '../contrast.tsx'

/**
 * Accessibility (from the menu): for now one setting, the colour of the live text.
 *   Default: the house Commie Red.
 *   High contrast: every bit of live red text in Case File Beige instead (contrast.tsx).
 * The chosen option is filled in its own colour; the other previews itself in the colour it sets. The
 * choice applies at once, everywhere, and is remembered. The × returns to the menu.
 */
const OPTIONS = [
  { high: false, label: 'Default', colour: LIVE.red },
  { high: true, label: 'High contrast', colour: LIVE.beige },
]

export function Accessibility({ onClose }: { onClose: () => void }) {
  const { high, setHigh } = useContrast()
  return (
    <motion.section
      aria-label="Accessibility"
      className="absolute inset-0 z-50 flex flex-col items-center bg-[#131212] pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {/* Top bar: the heading in the round pill's styling (RoundStatus), opposite the ×. */}
      <nav className="flex w-full items-center justify-between px-6 pb-6">
        <h2 className="flex h-[36px] items-center rounded-full bg-black-tape px-[16px] font-display text-[12px] whitespace-nowrap text-commie-red uppercase">
          <span className="cta-label trim-cap leading-none">Accessibility</span>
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

      <div className="flex w-full flex-1 flex-col items-center gap-[40px] px-6 pt-[40px]">
        <div className="flex w-full max-w-[354px] flex-col gap-[16px]">
          <Redact as="p" className="trim-cap font-display text-[12px] leading-none tracking-[1.2px] text-commie-red uppercase" delay={0.1}>
            Experience colour
          </Redact>
          <div role="radiogroup" aria-label="Experience colour" className="flex flex-col gap-[14px]">
            {OPTIONS.map((o) => {
              const on = o.high === high
              return (
                <motion.button
                  key={o.label}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setHigh(o.high)}
                  whileTap={{ scale: 0.97 }}
                  // Selected: filled in the colour it sets (Commie Red with beige print; Case File
                  // Beige with Black Tape print). Otherwise an outline,
                  // with its sample and label in the colour it sets.
                  initial={false}
                  animate={
                    on
                      ? o.high
                        ? { backgroundColor: LIVE.beige, borderColor: LIVE.beige, color: '#1b1b1b' }
                        : { backgroundColor: LIVE.red, borderColor: LIVE.red, color: LIVE.beige }
                      : { backgroundColor: 'rgba(215, 12, 62, 0)', borderColor: 'rgba(240, 225, 212, 0.14)', color: o.colour }
                  }
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                  className="flex w-full cursor-pointer items-center gap-[18px] rounded-[20px] border-[3px] p-[18px] text-left"
                >
                  {/* Tracked in to half the font's natural gap between the two letters (~8.7px → ~4.4px). */}
                  <span className="trim-cap font-dreamboat text-[34px] leading-none tracking-[-4.35px]">Aa</span>
                  <span className="trim-cap flex-1 font-display text-[16px] leading-none tracking-[0.8px] uppercase">{o.label}</span>
                  {/* Selected mark. */}
                  <span aria-hidden className="flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 border-current">
                    {on && <span className="size-[10px] rounded-full bg-current" />}
                  </span>
                </motion.button>
              )
            })}
          </div>
        </div>
      </div>
    </motion.section>
  )
}
