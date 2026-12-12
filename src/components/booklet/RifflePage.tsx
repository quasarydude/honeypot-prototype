import cheers from '../../assets/booklet/cheers.png'
import conversation from '../../assets/booklet/conversation.png'
import conversationAccessible from '../../assets/booklet/conversation-accessible.png'
import lipstick from '../../assets/foil/lipstick.png'
import { useContrast } from '../contrast.tsx'
import { ART_SCALE } from './settings.ts'

// The riffled pages' illustrations, in the order they go by. Not mission 1's: that's the page you
// land on straight after.
export const RIFFLE_ART = [lipstick, cheers, conversation]

// Accessible (high contrast) versions, where one has been drawn.
const ACCESSIBLE: Record<string, string> = { [conversation]: conversationAccessible }

/** Mission pages' copy sits COPY_DROP × 2 lower than centre; the riffled pages match. */
const DROP = 7 * 2

/**
 * A page riffled past on the way in: an illustration over two paragraphs of body copy
 * (placeholder lorem ipsum), printed plainly (no redaction). The copy is the mission pages'
 * serif ("has taken a keen interest in you.") at half size: Prelom semibold 9px, 1.3 leading,
 * half the tracking. `grey`: the black book's, printed in greyscale.
 */
const RIFFLE_COPY = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
]
export function RifflePage({ art, grey = false }: { art: string; grey?: boolean }) {
  const { high } = useContrast()
  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      style={{ paddingTop: DROP, filter: grey ? 'grayscale(1)' : undefined }}
    >
      <div className="flex w-[274px] flex-col items-center justify-center gap-[30px]" style={{ height: 566 }}>
        {/* Drawn at the mission pages' size (ART_SCALE), centred in the same 339px band. */}
        <div className="flex h-[339px] shrink-0 items-center justify-center">
          <img
            src={(high && ACCESSIBLE[art]) || art}
            alt=""
            draggable={false}
            className="shrink-0 select-none"
            style={{ width: 254 * ART_SCALE, height: 339 * ART_SCALE }}
          />
        </div>
        <div className="flex w-[213px] flex-col gap-[9px] font-serif text-[9px] leading-[1.3] font-semibold tracking-[0.3px] text-commie-red">
          {RIFFLE_COPY.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </div>
    </div>
  )
}
