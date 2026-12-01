import { SUPPLEMENT_BY_ID } from './checkFormula'
import type { Item } from './types'

export const FDA_DISCLAIMER =
  'These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.'

/** 21 CFR 101.17(e) */
export const IRON_WARNING =
  'WARNING: Accidental overdose of iron-containing products is a leading cause of fatal poisoning in children under 6. Keep this product out of reach of children. In case of accidental overdose, call a doctor or poison control center immediately.'

export const formatFormulaNo = (n: number) => String(n).padStart(4, '0')

export const sanitizeImprint = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)

export function defaultImprint(formulaNo: number, name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
  return initials ? sanitizeImprint(initials) : `S${String(formulaNo % 1000).padStart(3, '0')}`
}

export interface FactsRow { name: string; amount: string; dv: string }
export interface LabelContent {
  front: { wordmark: string; formula: string; madeFor: string; count: string }
  facts: FactsRow[]
  directions: string
  disclaimer: string
  ironWarning: string | null
}

const num = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 10) / 10))
const pct = (r: number) => (r < 0.01 ? '<1%' : `${Math.round(r * 100)}%`)

export function buildLabel({ formulaNo, name, items }: { formulaNo: number; name: string; items: Item[] }): LabelContent {
  const active = items.filter((i) => i.dose > 0 && SUPPLEMENT_BY_ID[i.id])
  const facts = active.map(({ id, dose }): FactsRow => {
    const s = SUPPLEMENT_BY_ID[id]
    if (id === 'folic-acid') {
      const dfe = dose * (s.dvFactor ?? 1)
      return { name: 'Folate', amount: `${num(dfe)} mcg DFE (${num(dose)} mcg folic acid)`, dv: s.dv ? pct(dfe / s.dv) : '†' }
    }
    return { name: s.name, amount: `${num(dose)} ${s.unit}`, dv: s.dv ? pct(dose / s.dv) : '†' }
  })
  const who = name.trim()
  return {
    front: {
      wordmark: 'SPLIT',
      formula: `Custom Formula No. ${formatFormulaNo(formulaNo)}`,
      madeFor: `Made for ${who || 'you'}`,
      count: '30 capsules · Dietary Supplement',
    },
    facts,
    directions: 'Take 1 capsule daily.',
    disclaimer: FDA_DISCLAIMER,
    ironWarning: active.some((i) => i.id === 'iron') ? IRON_WARNING : null,
  }
}
