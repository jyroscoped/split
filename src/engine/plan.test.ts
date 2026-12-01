import { describe, expect, it } from 'vitest'
import { dailyPlan } from './plan'
import supplements from '../data/supplements.json'

const f = (...ids: string[]) => ids.map((id) => ({ id, dose: 10 }))

describe('timing data', () => {
  it('gives every supplement a timing, food rule and goal', () => {
    for (const s of supplements as Record<string, unknown>[]) {
      expect(['morning', 'evening', 'bedtime', 'any'], s.id as string).toContain(s.timing)
      expect([null, 'fat', 'food', 'empty'], s.id as string).toContain(s.withFood)
      expect(typeof s.goal, s.id as string).toBe('string')
    }
  })
})

describe('dailyPlan timing', () => {
  it('has a neutral default for an empty formula', () => {
    expect(dailyPlan([])).toMatchObject({ timing: 'any', phrase: 'at the same time each day', reasons: [], goals: [] })
  })
  it('puts stimulants in the morning', () => {
    expect(dailyPlan(f('caffeine'))).toMatchObject({ timing: 'morning', phrase: 'in the morning' })
  })
  it('puts melatonin before bed', () => {
    expect(dailyPlan(f('melatonin')).phrase).toBe('30-60 minutes before bed')
  })
  it('flags morning + bedtime ingredients as a split', () => {
    const p = dailyPlan(f('caffeine', 'melatonin'))
    expect(p.timing).toBe('split')
    expect(p.reasons[0]).toMatch(/Caffeine.*Melatonin/)
  })
  it('uses a meal for fat-soluble vitamins', () => {
    const p = dailyPlan(f('vitamin-d'))
    expect(p.phrase).toBe('with a meal')
    expect(p.reasons.join(' ')).toMatch(/Vitamin D3.*fat/)
  })
  it('combines morning + food into "with breakfast"', () => {
    expect(dailyPlan(f('caffeine', 'vitamin-d')).phrase).toBe('with breakfast')
  })
  it('combines evening + food into "with dinner"', () => {
    expect(dailyPlan(f('magnesium', 'zinc')).phrase).toBe('with dinner')
  })
  it('keeps iron alone on an empty stomach, in one reason', () => {
    const p = dailyPlan(f('iron'))
    expect(p.phrase).toBe('in the morning on an empty stomach')
    expect(p.reasons).toEqual(['Iron absorbs best in the morning on an empty stomach.'])
  })
  it('merges iron\'s timing and food advice into a single line', () => {
    const iron = dailyPlan(f('iron', 'calcium')).reasons.filter((r) => r.includes('Iron'))
    expect(iron).toEqual(['Iron absorbs best in the morning on an empty stomach, but the rest need food, so a light breakfast is the compromise.'])
  })
  it('still names other morning ingredients separately', () => {
    const p = dailyPlan(f('caffeine', 'iron', 'vitamin-d'))
    expect(p.reasons[0]).toBe('Caffeine works best earlier in the day.')
    expect(p.reasons.filter((r) => r.includes('Iron'))).toHaveLength(1)
  })
  it('lets food win over iron\'s empty-stomach preference, and says so', () => {
    const p = dailyPlan(f('iron', 'calcium'))
    expect(p.phrase).toBe('with breakfast')
    expect(p.reasons.join(' ')).toMatch(/Iron.*empty stomach/)
  })
  it('caps reasons at three', () => {
    expect(dailyPlan(f('iron', 'calcium', 'vitamin-d', 'caffeine', 'zinc')).reasons.length).toBeLessThanOrEqual(3)
  })
  it('ignores zero-dose items', () => {
    expect(dailyPlan([{ id: 'melatonin', dose: 0 }]).timing).toBe('any')
  })
})

describe('dailyPlan goals', () => {
  it('groups ingredients by what they are commonly taken for, in formula order', () => {
    expect(dailyPlan(f('vitamin-d', 'iron', 'calcium')).goals).toEqual([
      { goal: 'Bone health', ids: ['vitamin-d', 'calcium'] },
      { goal: 'Iron levels', ids: ['iron'] },
    ])
  })
})
