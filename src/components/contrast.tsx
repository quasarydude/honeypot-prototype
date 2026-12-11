import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

/**
 * The colour setting (Accessibility screen): 'standard' is the house look; 'high' (high
 * contrast) swaps every bit of live Commie Red text for Case File Beige. Red grounds, cards,
 * borders and the illustrations stay as they are; only text (and text-coloured icons) changes.
 *
 * It sets `hc` on <html>, which index.css uses to recolour anything styled `text-commie-red`;
 * text coloured inline (animated colours) asks `useLiveRed()` instead. Kept between visits.
 */
const KEY = 'honeypot.contrast'
export const LIVE = { red: '#d70c3e', beige: '#f0e1d4' }

const ContrastContext = createContext<{ high: boolean; setHigh: (high: boolean) => void }>({
  high: false,
  setHigh: () => {},
})

const stored = () => {
  try {
    return localStorage.getItem(KEY) === 'high'
  } catch {
    return false
  }
}

export function ContrastProvider({ children }: { children: ReactNode }) {
  const [high, setHigh] = useState(stored)
  useEffect(() => {
    document.documentElement.classList.toggle('hc', high)
    try {
      localStorage.setItem(KEY, high ? 'high' : 'standard')
    } catch {
      // private mode: just don't remember it
    }
  }, [high])
  return <ContrastContext.Provider value={{ high, setHigh }}>{children}</ContrastContext.Provider>
}

export const useContrast = () => useContext(ContrastContext)

/** The colour live red text should be right now: Commie Red, or Case File Beige in high contrast. */
export const useLiveRed = () => (useContrast().high ? LIVE.beige : LIVE.red)
