import { useSyncExternalStore } from 'react'

/**
 * The game's round results, kept for the session (across screens): round number → outcome.
 * Set when the other player's assessment is decided; the round counter shows them.
 */
export type Outcome = 'win' | 'loss'

/** A decided round: its outcome, and a seed so its hand-drawn mark is its own (and stays the same on every screen). */
export type RoundResult = { outcome: Outcome; seed: number }

let results: Record<number, RoundResult> = {}
const listeners = new Set<() => void>()

export function setRoundResult(round: number, outcome: Outcome) {
  if (results[round]?.outcome === outcome) return
  results = { ...results, [round]: { outcome, seed: Math.floor(Math.random() * 2 ** 31) } }
  for (const l of listeners) l()
}

export function useRoundResults() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => results,
  )
}
