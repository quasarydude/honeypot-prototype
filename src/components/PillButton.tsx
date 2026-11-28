import { motion, type HTMLMotionProps } from 'motion/react'
import type { ReactNode } from 'react'

type Variant = 'outline' | 'solid' | 'beige'

const styles: Record<Variant, string> = {
  // Host a Game (1205:2406): 3px Commie Red outline. (Mobile only: no hover states.)
  outline: 'border-3 border-commie-red text-commie-red bg-transparent',
  // Join a Game (1205:2409): solid Commie Red, Black Tape text.
  solid: 'bg-commie-red text-black-tape',
  // As Host a Game, in Case File Beige: for the dark table (e.g. Continue under a result card).
  beige: 'border-3 border-case-file-beige text-case-file-beige bg-transparent',
}

type Props = Omit<HTMLMotionProps<'button'>, 'children'> & {
  variant: Variant
  children: ReactNode
}

export function PillButton({ variant, className = '', children, ...rest }: Props) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={`flex h-[77px] w-full cursor-pointer items-center justify-center gap-[8.77px] rounded-full font-display text-[20px] uppercase focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-commie-red ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  )
}
