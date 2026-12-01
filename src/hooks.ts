import { useSyncExternalStore } from 'react'

function mq(query: string) {
  return (cb: () => void) => {
    const m = window.matchMedia(query)
    m.addEventListener('change', cb)
    return () => m.removeEventListener('change', cb)
  }
}
const useMedia = (q: string) => useSyncExternalStore(mq(q), () => window.matchMedia(q).matches, () => false)

export const MOBILE_QUERY = '(max-width: 699px)'
export const useIsMobile = () => useMedia(MOBILE_QUERY)
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)')
export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Heuristic for phones that will struggle with transmission (glass) passes. */
export function isWeakDevice() {
  if (new URLSearchParams(location.search).has('lite')) return true
  const nav = navigator as Navigator & { deviceMemory?: number }
  const mobile = window.matchMedia('(pointer: coarse)').matches
  return mobile && ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3)
}
