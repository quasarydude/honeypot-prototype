import { WORDMARK_LETTERS, WORDMARK_VIEWBOX } from './wordmarkPaths.ts'

/** HONEYPOT wordmark (Figma 1205:2392). Static: the logo is always shown as-is. */
export function Wordmark() {
  return (
    <svg
      viewBox={WORDMARK_VIEWBOX}
      className="block h-auto w-full text-commie-red"
      role="img"
      aria-label="Honeypot"
    >
      {WORDMARK_LETTERS.map((d, i) => (
        <path key={i} d={d} fill="currentColor" />
      ))}
    </svg>
  )
}
