import { describe, expect, it } from 'vitest'
import { autoFit } from './autofit'
import { checkFormula, SUPPLEMENT_BY_ID } from './checkFormula'
import type { Item } from './types'

const f = (...pairs: [string, number][]): Item[] => pairs.map(([id, dose]) => ({ id, dose }))
const problems = (items: Item[], n = 1) =>
  new Set(checkFormula(items, n).alerts.filter((a) => a.level !== 'info' && a.kind !== 'capacity').map((a) => a.key))
const dose = (items: Item[], id: string) => items.find((i) => i.id === id)!.dose
const coverage = (items: Item[], id: string) => dose(items, id) / (SUPPLEMENT_BY_ID[id].dv ?? SUPPLEMENT_BY_ID[id].default)

const starter = f(['vitamin-d', 25], ['calcium', 200], ['iron', 18], ['vitamin-c', 250]) // 85% full

describe('autoFit: under-filled capsule', () => {
  it('fills to 100% (within rounding)', () => {
    const r = checkFormula(autoFit(starter, 1))
    expect(r.fill).toBeGreaterThanOrEqual(0.995)
    expect(r.fill).toBeLessThanOrEqual(1)
  })
  it('only ever raises doses when filling', () => {
    const out = autoFit(starter, 1)
    for (const i of starter) expect(dose(out, i.id)).toBeGreaterThanOrEqual(i.dose)
  })
  it('adds most to what the user is furthest from needing (lowest % of Daily Value)', () => {
    const calm = f(['vitamin-d', 25], ['calcium', 100], ['vitamin-c', 250]) // no conflicts
    const out = autoFit(calm, 1)
    // calcium starts at 8% DV, vitamin C at 278%: calcium gains, vitamin C does not
    expect(dose(out, 'calcium')).toBeGreaterThan(100)
    expect(dose(out, 'vitamin-c')).toBe(250)
  })
  it('does not raise anything involved in an existing warning (calcium + iron)', () => {
    const out = autoFit(starter, 1)
    expect(dose(out, 'calcium')).toBe(200)
    expect(dose(out, 'iron')).toBe(18)
  })
  it('never creates a new warning or error', () => {
    const out = autoFit(starter, 1)
    for (const k of problems(out)) expect(problems(starter).has(k), k).toBe(true)
  })
  it('respects conditional rules, e.g. zinc stays under 30 mg without copper', () => {
    const out = autoFit(f(['zinc', 10], ['vitamin-c', 100]), 1)
    expect(dose(out, 'zinc')).toBeLessThan(30)
    expect(problems(out).size).toBe(0)
  })
  it('stops short of 100% rather than break a limit', () => {
    const out = autoFit(f(['vitamin-d', 25]), 1)
    expect(dose(out, 'vitamin-d')).toBeLessThan(80) // 80% of the 100 mcg UL
    expect(checkFormula(out).fill).toBeLessThan(1)
  })
  it('fills across several capsules per day', () => {
    const r = checkFormula(autoFit(starter, 2), 2)
    expect(r.fill).toBeGreaterThanOrEqual(0.995)
    expect(r.fill).toBeLessThanOrEqual(1)
  })
})

describe('autoFit: over-filled capsule', () => {
  const big = f(['calcium', 300], ['magnesium', 100], ['vitamin-c', 250]) // 1,700 mg
  it('trims to exactly fit (within rounding)', () => {
    const r = checkFormula(autoFit(big, 1))
    expect(r.fill).toBeGreaterThanOrEqual(0.995)
    expect(r.fill).toBeLessThanOrEqual(1)
    expect(r.alerts.some((a) => a.kind === 'capacity')).toBe(false)
  })
  it('only ever lowers doses when trimming, and keeps every ingredient', () => {
    const out = autoFit(big, 1)
    for (const i of big) {
      expect(dose(out, i.id)).toBeLessThanOrEqual(i.dose)
      expect(dose(out, i.id)).toBeGreaterThan(0)
    }
  })
  it('trims what is most over its Daily Value first', () => {
    const out = autoFit(big, 1)
    // vitamin C is at 278% DV, calcium at 23%: vitamin C gives up the most coverage
    const drop = (id: string) => coverage(big, id) - coverage(out, id)
    expect(drop('vitamin-c')).toBeGreaterThan(drop('calcium'))
  })
})

describe('autoFit: edge cases', () => {
  it('returns an empty formula unchanged', () => {
    expect(autoFit([], 1)).toEqual([])
  })
  it('leaves zero-dose items alone', () => {
    expect(dose(autoFit(f(['iron', 0], ['vitamin-c', 100]), 1), 'iron')).toBe(0)
  })
})
