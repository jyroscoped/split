import supplementsJson from '../data/supplements.json'
import interactionsJson from '../data/interactions.json'
import type { Alert, FormulaResult, Item, Level, Part, Rule, Supplement } from './types'

/** A size 000 capsule holds roughly 1,000 mg of typical supplement powder. */
export const CAPSULE_CAPACITY_MG = 1000
export const UL_WARN_RATIO = 0.8
export const PENALTY: Record<Level, number> = { error: 30, warn: 10, info: 0 }

export const SUPPLEMENTS = supplementsJson as Supplement[]
export const RULES = interactionsJson as Rule[]
export const SUPPLEMENT_BY_ID: Record<string, Supplement> = Object.fromEntries(SUPPLEMENTS.map((s) => [s.id, s]))

const TO_MG = { mg: 1, mcg: 0.001 } as const
const LEVEL_ORDER: Record<Level, number> = { error: 0, warn: 1, info: 2 }

/** mg of powder (active + salt/carrier) that `dose` of the nutrient takes up in the capsule. */
export function powderMg(id: string, dose: number): number {
  const s = SUPPLEMENT_BY_ID[id]
  if (!s) return 0
  return dose * TO_MG[s.unit] * s.massFactor
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(1))

/**
 * Pure rules engine. Given a formula, returns alerts, a 0-100 score and the
 * powder breakdown used to draw the pill.
 */
export function checkFormula(items: Item[], capsules = 1): FormulaResult {
  const perDay = Math.max(1, Math.round(capsules))
  const capacityMg = perDay * CAPSULE_CAPACITY_MG
  const active = items.filter((i) => i.dose > 0 && SUPPLEMENT_BY_ID[i.id])
  const dose = new Map(active.map((i) => [i.id, i.dose]))
  const alerts: Alert[] = []

  // 1. Dose vs. tolerable upper intake level
  for (const { id, dose: d } of active) {
    const s = SUPPLEMENT_BY_ID[id]
    if (s.ul == null) continue
    const ratio = d / s.ul
    if (ratio < UL_WARN_RATIO) continue
    const over = ratio > 1
    const pct = Math.round(ratio * 100)
    alerts.push({
      key: `ul:${id}`,
      kind: 'ul',
      level: over ? 'error' : 'warn',
      title: `${s.name} at ${pct}% of upper limit`,
      msg: `${fmt(d)} ${s.unit} vs. a ${fmt(s.ul)} ${s.unit} adult UL${s.ulNote ? ` (${s.ulNote.toLowerCase()})` : ''}.`,
      fix: over ? `Lower to ${fmt(s.ul)} ${s.unit} or less.` : undefined,
      source: { label: `NIH ODS: ${s.name} fact sheet`, url: `https://${s.source}` },
      ids: [id],
    })
  }

  // 2-4. Pair, conditional and single-ingredient rules
  RULES.forEach((r, n) => {
    const a = dose.get(r.a)
    if (a === undefined) return
    let ids: string[]
    switch (r.type) {
      case 'pair':
        if (!dose.has(r.b)) return
        if (r.minA !== undefined && a < r.minA) return
        ids = [r.a, r.b]
        break
      case 'without':
        if (a < r.minA || dose.has(r.missing)) return
        ids = [r.a]
        break
      case 'single':
        if (r.minA !== undefined && a < r.minA) return
        if (r.aboveA !== undefined && a <= r.aboveA) return
        ids = [r.a]
        break
    }
    alerts.push({ key: `${r.type}:${n}:${ids.join('+')}`, kind: r.type, level: r.level, title: r.title, msg: r.msg, fix: r.fix, source: r.source, ids })
  })

  // 5. Capsule capacity
  const parts0 = active.map(({ id, dose: d }) => ({ id, mg: powderMg(id, d) }))
  const totalMg = parts0.reduce((s, p) => s + p.mg, 0)
  const capsulesNeeded = Math.max(1, Math.ceil(totalMg / CAPSULE_CAPACITY_MG))
  if (totalMg > capacityMg) {
    const where = perDay === 1 ? 'a size 000 capsule' : `${perDay} size 000 capsules`
    alerts.push({
      key: 'capacity',
      kind: 'capacity',
      level: 'error',
      title: `Over capsule capacity (${Math.round((totalMg / capacityMg) * 100)}%)`,
      msg: `${fmt(Math.round(totalMg))} mg of powder won't fit ${where} (~${fmt(capacityMg)} mg).`,
      fix: `Split into ${capsulesNeeded} capsules/day.`,
      ids: active.map((i) => i.id),
    })
  }

  alerts.sort((x, y) => LEVEL_ORDER[x.level] - LEVEL_ORDER[y.level])
  const penalty = alerts.reduce((s, a) => s + PENALTY[a.level], 0)
  const parts: Part[] = parts0.map((p) => ({ ...p, share: totalMg ? p.mg / totalMg : 0 }))

  return {
    alerts,
    score: Math.max(0, 100 - penalty),
    totalMg,
    capacityMg,
    capsules: perDay,
    capsulesNeeded,
    fill: totalMg / capacityMg,
    parts,
  }
}
