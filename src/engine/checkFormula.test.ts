import { describe, expect, it } from 'vitest'
import { CAPSULE_CAPACITY_MG, checkFormula, powderMg } from './checkFormula'
import supplements from '../data/supplements.json'
import interactions from '../data/interactions.json'
import type { Alert, Item } from './types'

const f = (...pairs: [string, number][]): Item[] => pairs.map(([id, dose]) => ({ id, dose }))
const byKind = (alerts: Alert[], kind: Alert['kind']) => alerts.filter((a) => a.kind === kind)
const levels = (alerts: Alert[]) => alerts.map((a) => a.level)

describe('data integrity', () => {
  const ids = new Set(supplements.map((s) => s.id))

  it('has unique supplement ids', () => {
    expect(ids.size).toBe(supplements.length)
  })

  it('only references known supplements in rules', () => {
    for (const r of interactions as Record<string, unknown>[]) {
      for (const key of ['a', 'b', 'missing']) {
        if (r[key] !== undefined) expect(ids.has(r[key] as string), `${key}=${r[key]}`).toBe(true)
      }
    }
  })

  it('matches the adult upper limits from the brief', () => {
    const expected: Record<string, [number, string]> = {
      'vitamin-d': [100, 'mcg'], 'vitamin-c': [2000, 'mg'], zinc: [40, 'mg'], iron: [45, 'mg'],
      calcium: [2500, 'mg'], magnesium: [350, 'mg'], 'vitamin-a': [3000, 'mcg'], b6: [100, 'mg'],
      'folic-acid': [1000, 'mcg'], selenium: [400, 'mcg'], copper: [10, 'mg'], 'vitamin-e': [1000, 'mg'],
    }
    for (const [id, [ul, unit]] of Object.entries(expected)) {
      const s = supplements.find((x) => x.id === id)!
      expect([s.ul, s.unit], id).toEqual([ul, unit])
    }
  })

  it('includes the no-UL extras with ul = null', () => {
    for (const id of ['b12', 'k2', 'melatonin', 'caffeine', 'l-theanine', 'ashwagandha', 'ginkgo']) {
      expect(supplements.find((x) => x.id === id)?.ul, id).toBeNull()
    }
  })
})

describe('powderMg (mass of the bound compound)', () => {
  it('scales mg doses by massFactor: 18 mg iron -> 90 mg bisglycinate', () => {
    expect(powderMg('iron', 18)).toBeCloseTo(90)
  })
  it('converts mcg to mg before scaling: 25 mcg D3 -> 10 mg beadlet', () => {
    expect(powderMg('vitamin-d', 25)).toBeCloseTo(10)
  })
  it('makes 300 mg calcium about 750 mg of carbonate', () => {
    expect(powderMg('calcium', 300)).toBeCloseTo(750)
  })
  it('returns 0 for unknown ids', () => {
    expect(powderMg('unobtainium', 50)).toBe(0)
  })
})

describe('empty and trivial formulas', () => {
  it('scores an empty formula 100 with no alerts', () => {
    const r = checkFormula([])
    expect(r.score).toBe(100)
    expect(r.alerts).toEqual([])
    expect(r.totalMg).toBe(0)
  })
  it('ignores zero-dose items entirely', () => {
    const r = checkFormula(f(['calcium', 0], ['iron', 18]))
    expect(byKind(r.alerts, 'pair')).toEqual([])
    expect(r.parts.map((p) => p.id)).toEqual(['iron'])
  })
})

describe('dose vs. upper limit', () => {
  it('says nothing below 80% of UL', () => {
    expect(byKind(checkFormula(f(['iron', 35])).alerts, 'ul')).toEqual([]) // 77.8%
  })
  it('warns at exactly 80% of UL', () => {
    const [a] = byKind(checkFormula(f(['iron', 36])).alerts, 'ul')
    expect(a.level).toBe('warn')
    expect(a.ids).toEqual(['iron'])
    expect(a.title).toContain('80%')
  })
  it('still warns (not error) at exactly 100%', () => {
    expect(levels(byKind(checkFormula(f(['zinc', 40])).alerts, 'ul'))).toEqual(['warn'])
  })
  it('errors when over 100%', () => {
    expect(levels(byKind(checkFormula(f(['zinc', 41])).alerts, 'ul'))).toEqual(['error'])
  })
  it('compares in the supplement unit (mcg for vitamin D)', () => {
    expect(levels(byKind(checkFormula(f(['vitamin-d', 125])).alerts, 'ul'))).toEqual(['error'])
  })
  it('never raises UL alerts for supplements without a UL', () => {
    expect(byKind(checkFormula(f(['b12', 1000])).alerts, 'ul')).toEqual([])
  })
})

describe('pair interactions', () => {
  it('warns on calcium + iron', () => {
    const [a] = byKind(checkFormula(f(['calcium', 200], ['iron', 18])).alerts, 'pair')
    expect(a.level).toBe('warn')
    expect(a.msg).toMatch(/absorption/)
    expect(a.ids.sort()).toEqual(['calcium', 'iron'])
  })
  it('matches pairs regardless of order in the formula', () => {
    expect(byKind(checkFormula(f(['iron', 18], ['calcium', 200])).alerts, 'pair')).toHaveLength(1)
  })
  it('does not fire with only one of the pair', () => {
    expect(byKind(checkFormula(f(['calcium', 200])).alerts, 'pair')).toEqual([])
  })
  it('errors on 5-HTP + St. John\'s Wort (serotonin syndrome)', () => {
    const pair = byKind(checkFormula(f(['5htp', 100], ['st-johns-wort', 300])).alerts, 'pair')
    expect(pair.map((a) => [a.level, a.msg])).toEqual([['error', expect.stringMatching(/[Ss]erotonin syndrome/)]])
  })
  it('warns on ginkgo + vitamin E (bleeding)', () => {
    const [a] = byKind(checkFormula(f(['ginkgo', 120], ['vitamin-e', 15])).alerts, 'pair')
    expect([a.level, a.msg]).toEqual(['warn', expect.stringMatching(/bleeding/)])
  })
  it('warns on melatonin + caffeine (opposite effects)', () => {
    const [a] = byKind(checkFormula(f(['melatonin', 1], ['caffeine', 100])).alerts, 'pair')
    expect([a.level, a.msg]).toEqual(['warn', expect.stringMatching(/[Oo]pposite/)])
  })
  it.each([
    ['vitamin-c', 'iron'],
    ['vitamin-d', 'calcium'],
    ['caffeine', 'l-theanine'],
  ])('marks %s + %s as an info-level good pairing', (a, b) => {
    const pair = byKind(checkFormula(f([a, 50], [b, 10])).alerts, 'pair').filter((x) => x.ids.includes(a) && x.ids.includes(b))
    expect(levels(pair)).toEqual(['info'])
  })
})

describe('conditional "without" rules', () => {
  it('warns on zinc >= 30 mg with no copper', () => {
    const [a] = byKind(checkFormula(f(['zinc', 30])).alerts, 'without')
    expect([a.level, a.msg]).toEqual(['warn', expect.stringMatching(/copper deficiency/)])
    expect(a.ids).toEqual(['zinc'])
  })
  it('is silent for zinc under 30 mg', () => {
    expect(byKind(checkFormula(f(['zinc', 29])).alerts, 'without')).toEqual([])
  })
  it('is silent once copper is added', () => {
    expect(byKind(checkFormula(f(['zinc', 30], ['copper', 2])).alerts, 'without')).toEqual([])
  })
  it('warns on folic acid >= 800 mcg with no B12', () => {
    const [a] = byKind(checkFormula(f(['folic-acid', 800])).alerts, 'without')
    expect([a.level, a.msg]).toEqual(['warn', expect.stringMatching(/mask B12/)])
  })
  it('is silent for folic acid with B12', () => {
    expect(byKind(checkFormula(f(['folic-acid', 900], ['b12', 25])).alerts, 'without')).toEqual([])
  })
  it('treats a zero-dose copper as missing', () => {
    expect(byKind(checkFormula(f(['zinc', 30], ['copper', 0])).alerts, 'without')).toHaveLength(1)
  })
})

describe('single-ingredient rules', () => {
  it('warns that St. John\'s Wort weakens medications', () => {
    const [a] = byKind(checkFormula(f(['st-johns-wort', 300])).alerts, 'single')
    expect([a.level, a.msg]).toEqual(['warn', expect.stringMatching(/medications/)])
  })
  it('applies dose thresholds: caffeine 150 mg is fine', () => {
    expect(byKind(checkFormula(f(['caffeine', 150])).alerts, 'single')).toEqual([])
  })
  it('warns at 200 mg caffeine', () => {
    expect(levels(byKind(checkFormula(f(['caffeine', 200])).alerts, 'single'))).toEqual(['warn'])
  })
  it('adds an error above 400 mg caffeine', () => {
    expect(levels(byKind(checkFormula(f(['caffeine', 450])).alerts, 'single')).sort()).toEqual(['error', 'warn'])
  })
  it('uses a strict "above" threshold for melatonin (5 mg ok, 5.5 mg warns)', () => {
    expect(byKind(checkFormula(f(['melatonin', 5])).alerts, 'single')).toEqual([])
    expect(byKind(checkFormula(f(['melatonin', 5.5])).alerts, 'single')).toHaveLength(1)
  })
})

describe('capsule capacity', () => {
  it('uses a ~1,000 mg size 000 capsule', () => {
    expect(CAPSULE_CAPACITY_MG).toBe(1000)
  })
  it('allows exactly 1,000 mg', () => {
    const r = checkFormula(f(['vitamin-c', 1000]))
    expect(byKind(r.alerts, 'capacity')).toEqual([])
    expect(r.fill).toBeCloseTo(1)
  })
  it('errors over capacity with the split-capsule fix', () => {
    const r = checkFormula(f(['calcium', 300], ['magnesium', 100])) // 750 + 700 mg
    const [a] = byKind(r.alerts, 'capacity')
    expect(a.level).toBe('error')
    expect(a.fix).toBe('Split into 2 capsules/day.')
    expect(r.totalMg).toBeCloseTo(1450)
    expect(r.fill).toBeCloseTo(1.45)
  })
  it('lists every ingredient in the capacity alert', () => {
    const [a] = byKind(checkFormula(f(['calcium', 300], ['magnesium', 100])).alerts, 'capacity')
    expect(a.ids.sort()).toEqual(['calcium', 'magnesium'])
  })
})

describe('parts (band shares)', () => {
  it('gives each ingredient its share of total powder weight', () => {
    const r = checkFormula(f(['iron', 18], ['vitamin-c', 360])) // 90 + 360
    expect(r.parts).toEqual([
      { id: 'iron', mg: 90, share: 0.2 },
      { id: 'vitamin-c', mg: 360, share: 0.8 },
    ])
  })
  it('shares sum to 1', () => {
    const r = checkFormula(f(['zinc', 15], ['iron', 18], ['vitamin-d', 25], ['b12', 25]))
    expect(r.parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(1)
  })
})

describe('score', () => {
  it('subtracts 10 per warning', () => {
    expect(checkFormula(f(['calcium', 200], ['iron', 18])).score).toBe(90)
  })
  it('subtracts 30 per error', () => {
    // pair error + 2 single warnings = 100 - 30 - 20
    expect(checkFormula(f(['5htp', 100], ['st-johns-wort', 300])).score).toBe(50)
  })
  it('does not penalise info alerts', () => {
    const r = checkFormula(f(['vitamin-c', 250], ['vitamin-d', 25]))
    expect(r.alerts.every((a) => a.level === 'info')).toBe(true)
    expect(r.score).toBe(100)
  })
  it('never goes below 0', () => {
    const r = checkFormula(f(
      ['5htp', 300], ['st-johns-wort', 900], ['caffeine', 500], ['melatonin', 10],
      ['iron', 65], ['zinc', 60], ['calcium', 1000], ['magnesium', 450],
    ))
    expect(r.score).toBe(0)
  })
})

describe('alert ordering', () => {
  it('sorts errors, then warnings, then info', () => {
    const r = checkFormula(f(['vitamin-c', 250], ['iron', 18], ['calcium', 300], ['magnesium', 100]))
    const order = levels(r.alerts)
    expect(order).toEqual([...order].sort((a, b) => 'ewi'.indexOf(a[0]) - 'ewi'.indexOf(b[0])))
    expect(order[0]).toBe('error')
    expect(order.at(-1)).toBe('info')
  })
  it('gives every alert a unique key', () => {
    const r = checkFormula(f(['caffeine', 450], ['melatonin', 8], ['iron', 50], ['calcium', 300]))
    expect(new Set(r.alerts.map((a) => a.key)).size).toBe(r.alerts.length)
  })
})

describe('capsules per day', () => {
  const big = f(['calcium', 300], ['magnesium', 100]) // 1,450 mg of powder
  it('defaults to one capsule', () => {
    expect(checkFormula(big).capacityMg).toBe(1000)
  })
  it('spreads capacity across capsules: 2/day holds 2,000 mg', () => {
    const r = checkFormula(big, 2)
    expect(r.capacityMg).toBe(2000)
    expect(byKind(r.alerts, 'capacity')).toEqual([])
    expect(r.fill).toBeCloseTo(0.725) // per-capsule fill
  })
  it('reports how many capsules the powder needs', () => {
    expect(checkFormula(big).capsulesNeeded).toBe(2)
    expect(checkFormula(f(['creatine', 5000])).capsulesNeeded).toBe(5)
    expect(checkFormula([]).capsulesNeeded).toBe(1)
  })
  it('names the needed count in the capacity fix', () => {
    const [a] = byKind(checkFormula(f(['creatine', 3000]), 2).alerts, 'capacity')
    expect(a.fix).toBe('Split into 3 capsules/day.')
  })
  it('does not change the score just for taking more capsules', () => {
    expect(checkFormula(big, 2).score).toBe(100)
  })
})

describe('creatine', () => {
  it('is available with no UL', () => {
    expect(supplements.find((s) => s.id === 'creatine')?.ul).toBeNull()
  })
  it('notes that a typical dose is bulky (info, no penalty)', () => {
    const r = checkFormula(f(['creatine', 3000]), 3)
    expect(levels(byKind(r.alerts, 'single'))).toEqual(['info'])
    expect(r.score).toBe(100)
  })
})

describe('calcium + iron is dose-dependent (Hallberg 1991: ~165 mg with a meal cut iron absorption 50-60%)', () => {
  it('ignores small amounts of calcium', () => {
    expect(byKind(checkFormula(f(['calcium', 140], ['iron', 18])).alerts, 'pair').filter((a) => a.ids.includes('calcium') && a.ids.includes('iron'))).toEqual([])
  })
  it('warns from 150 mg of calcium, with the size of the effect', () => {
    const [a] = byKind(checkFormula(f(['calcium', 150], ['iron', 18])).alerts, 'pair')
    expect(a.level).toBe('warn')
    expect(a.msg).toMatch(/50-60%/)
  })
  it('suggests a fix that works inside one capsule (no "take apart")', () => {
    const [a] = byKind(checkFormula(f(['calcium', 200], ['iron', 18])).alerts, 'pair')
    expect(a.fix).not.toMatch(/different time|apart/i)
    expect(a.fix).toMatch(/150 mg/)
  })
})

describe('sources', () => {
  it('cites a source for every pair and conditional rule', () => {
    for (const r of interactions as { type: string; source?: { url: string; label: string } }[]) {
      if (r.type === 'single' && r.source === undefined) continue
      expect(r.source?.url, JSON.stringify(r)).toMatch(/^https:\/\//)
      expect(r.source?.label.length).toBeGreaterThan(3)
    }
  })
  it('passes the source through to alerts, including UL alerts', () => {
    const r = checkFormula(f(['calcium', 200], ['iron', 50]))
    for (const a of r.alerts) expect(a.source?.url, a.key).toMatch(/^https:\/\//)
  })
})
