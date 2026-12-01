import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { useMemo } from 'react'
import { SUPPLEMENT_BY_ID, checkFormula } from '../engine/checkFormula'
import { defaultImprint, sanitizeImprint } from '../engine/label'
import type { Item } from '../engine/types'

export type Stage = 'closed' | 'opening' | 'build' | 'sealing' | 'sealed'

export const SWATCHES = ['#1F1E1C', '#E9E4D8', '#C2410C', '#2F5D50', '#2B4C7E', '#B4838D', '#E3B505', '#7A5BA6']

export const STARTER: Item[] = [
  { id: 'vitamin-d', dose: 25 },
  { id: 'calcium', dose: 200 },
  { id: 'iron', dose: 18 },
  { id: 'vitamin-c', dose: 250 },
]

interface FormulaState {
  items: Item[]
  color: string
  imprint: string
  name: string
  formulaNo: number
  stage: Stage
  twist: number
  skipRequested: number
  exploded: boolean
  pulse: { ids: string[]; n: number }
  lastAdded: string | null
  lowQuality: boolean
  add: (id: string) => void
  remove: (id: string) => void
  setDose: (id: string, dose: number) => void
  setColor: (c: string) => void
  setImprint: (s: string) => void
  setName: (s: string) => void
  setStage: (s: Stage) => void
  setTwist: (deg: number) => void
  skip: () => void
  toggleExplode: () => void
  pulseIds: (ids: string[]) => void
  setLowQuality: (v: boolean) => void
  reset: () => void
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export const useFormula = create<FormulaState>()(
  persist(
    (set, get) => ({
      items: STARTER,
      color: SWATCHES[2],
      imprint: '',
      name: '',
      formulaNo: 1 + Math.floor(Math.random() * 999),
      stage: 'closed',
      twist: 0,
      skipRequested: 0,
      exploded: false,
      pulse: { ids: [], n: 0 },
      lastAdded: null,
      lowQuality: false,
      add: (id) => {
        const s = SUPPLEMENT_BY_ID[id]
        if (!s || get().items.some((i) => i.id === id)) return
        set({ items: [...get().items, { id, dose: s.default }], lastAdded: id })
      },
      remove: (id) => set({ items: get().items.filter((i) => i.id !== id) }),
      setDose: (id, dose) => {
        const s = SUPPLEMENT_BY_ID[id]
        if (!s || !Number.isFinite(dose)) return
        set({ items: get().items.map((i) => (i.id === id ? { ...i, dose: clamp(dose, 0, s.max * 4) } : i)) })
      },
      setColor: (color) => set({ color }),
      setImprint: (s) => set({ imprint: sanitizeImprint(s) }),
      setName: (name) => set({ name: name.slice(0, 24) }),
      setStage: (stage) => set({ stage }),
      setTwist: (twist) => set({ twist: clamp(twist, 0, 720) }),
      skip: () => set({ skipRequested: get().skipRequested + 1 }),
      toggleExplode: () => set({ exploded: !get().exploded }),
      pulseIds: (ids) => set({ pulse: { ids, n: get().pulse.n + 1 } }),
      setLowQuality: (lowQuality) => set({ lowQuality }),
      reset: () =>
        set({ items: STARTER, imprint: '', name: '', exploded: false, stage: 'closed', twist: 0, formulaNo: 1 + Math.floor(Math.random() * 999) }),
    }),
    {
      name: 'split-formula',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items, color: s.color, imprint: s.imprint, name: s.name, formulaNo: s.formulaNo }),
    },
  ),
)

export function useResult() {
  const items = useFormula((s) => s.items)
  return useMemo(() => checkFormula(items), [items])
}

export function useImprint() {
  const imprint = useFormula((s) => s.imprint)
  const formulaNo = useFormula((s) => s.formulaNo)
  const name = useFormula((s) => s.name)
  return imprint || defaultImprint(formulaNo, name)
}
