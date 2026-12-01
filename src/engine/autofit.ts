import { CAPSULE_CAPACITY_MG, SUPPLEMENT_BY_ID, checkFormula, powderMg } from './checkFormula'
import type { Item } from './types'

/** Doses come out on a 0.1-unit grid, always rounded toward fitting. */
const GRID = 0.1
// strict floor: a cap of 29.99999 must become 29.9, never 30
const down = (x: number) => Math.floor(x / GRID) * GRID
const round1 = (x: number) => Math.round(x * 10) / 10

/** Warning/error keys other than capacity: the things autoFit must never add. */
function problems(items: Item[], capsules: number) {
  return new Set(
    checkFormula(items, capsules)
      .alerts.filter((a) => a.level !== 'info' && a.kind !== 'capacity')
      .map((a) => a.key),
  )
}

/** "Need" reference: the Daily Value, or the typical dose when there is no DV. */
const ref = (id: string) => {
  const s = SUPPLEMENT_BY_ID[id]
  return s.dv ?? s.default
}

/** Highest dose of `id` (up to its slider max) that adds no new warning or error. */
function safeCap(items: Item[], id: string, from: number, capsules: number, base: Set<string>) {
  const s = SUPPLEMENT_BY_ID[id]
  const ok = (d: number) => {
    for (const k of problems(items.map((i) => (i.id === id ? { id, dose: d } : i)), capsules)) if (!base.has(k)) return false
    return true
  }
  let lo = from
  let hi = Math.max(from, s.max)
  if (ok(hi)) return hi
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (ok(mid)) lo = mid
    else hi = mid
  }
  return lo
}

/** Smallest L with total(L) >= target (total is non-decreasing in L). */
function solve(total: (L: number) => number, target: number, hi: number) {
  let lo = 0
  if (total(hi) <= target) return hi
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (total(mid) <= target) lo = mid
    else hi = mid
  }
  return lo
}

/**
 * Pure: resize doses so the day's powder exactly fills the capsules.
 * Under-filled: raise whatever is furthest below its Daily Value first, never past a new warning,
 * and never anything already caught up in a warning or error.
 * Over-filled: trim whatever is furthest above its Daily Value first, keeping every ingredient.
 */
export function autoFit(items: Item[], capsules = 1): Item[] {
  const n = Math.max(1, Math.round(capsules))
  const target = n * CAPSULE_CAPACITY_MG
  const active = items.filter((i) => i.dose > 0 && SUPPLEMENT_BY_ID[i.id])
  if (!active.length) return items
  const current = new Map(active.map((i) => [i.id, i.dose]))
  const mass = (doses: Map<string, number>) => [...doses].reduce((t, [id, d]) => t + powderMg(id, d), 0)
  const total0 = mass(current)
  if (Math.abs(total0 - target) < 1e-6) return items

  let next: Map<string, number>
  if (total0 < target) {
    const base = problems(items, n)
    // don't deepen a problem that already exists: ingredients in a current warning/error stay put
    const flagged = new Set(
      checkFormula(items, n).alerts.filter((a) => a.level !== 'info' && a.kind !== 'capacity').flatMap((a) => a.ids),
    )
    const cap = new Map(active.map((i) => [i.id, flagged.has(i.id) ? i.dose : safeCap(items, i.id, i.dose, n, base)]))
    const at = (L: number) => new Map(active.map((i) => [i.id, Math.min(cap.get(i.id)!, Math.max(i.dose, L * ref(i.id)))]))
    const Lmax = Math.max(...active.map((i) => cap.get(i.id)! / ref(i.id)))
    const L = solve((x) => mass(at(x)), target, Lmax)
    next = new Map([...at(L)].map(([id, d]) => [id, Math.max(current.get(id)!, down(d))]))
  } else {
    const floor = (id: string) => Math.min(current.get(id)!, Math.max(GRID, SUPPLEMENT_BY_ID[id].step))
    const at = (L: number) => new Map(active.map((i) => [i.id, Math.min(i.dose, Math.max(floor(i.id), L * ref(i.id)))]))
    const L = solve((x) => mass(at(x)), target, Math.max(...active.map((i) => i.dose / ref(i.id))))
    next = new Map([...at(L)].map(([id, d]) => [id, Math.min(current.get(id)!, Math.max(floor(id), down(d)))]))
  }
  return items.map((i) => (next.has(i.id) ? { id: i.id, dose: round1(next.get(i.id)!) } : i))
}
