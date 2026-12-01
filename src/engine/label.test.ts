import { describe, expect, it } from 'vitest'
import { FDA_DISCLAIMER, IRON_WARNING, buildLabel, defaultImprint, formatFormulaNo, sanitizeImprint } from './label'

describe('imprint', () => {
  it('defaults to S + 3-digit formula number', () => {
    expect(defaultImprint(42, '')).toBe('S042')
  })
  it('uses initials from the name when one is given', () => {
    expect(defaultImprint(42, 'Daniel Golden')).toBe('DG')
    expect(defaultImprint(42, 'daniel')).toBe('D')
  })
  it('sanitizes user imprint to 4 uppercase alphanumerics', () => {
    expect(sanitizeImprint('ab-cde!')).toBe('ABCD')
  })
})

describe('formula number', () => {
  it('pads to 4 digits', () => {
    expect(formatFormulaNo(42)).toBe('0042')
  })
})

describe('buildLabel', () => {
  const base = { formulaNo: 42, name: 'Daniel', items: [{ id: 'vitamin-d', dose: 25 }, { id: 'ashwagandha', dose: 300 }] }

  it('writes the front label copy', () => {
    const l = buildLabel(base)
    expect(l.front).toEqual({
      wordmark: 'SPLIT',
      formula: 'Custom Formula No. 0042',
      madeFor: 'Made for Daniel',
      count: '30 capsules · Dietary Supplement',
    })
  })
  it('falls back to "Made for you" with no name', () => {
    expect(buildLabel({ ...base, name: '  ' }).front.madeFor).toBe('Made for you')
  })
  it('lists facts rows with amount and %DV, dagger when no DV', () => {
    const { facts } = buildLabel(base)
    expect(facts).toEqual([
      { name: 'Vitamin D3', amount: '25 mcg', dv: '125%' },
      { name: 'Ashwagandha', amount: '300 mg', dv: '†' },
    ])
  })
  it('shows folic acid as mcg DFE', () => {
    const { facts } = buildLabel({ ...base, items: [{ id: 'folic-acid', dose: 400 }] })
    expect(facts[0]).toEqual({ name: 'Folate', amount: '680 mcg DFE (400 mcg folic acid)', dv: '170%' })
  })
  it('always includes directions and the FDA disclaimer', () => {
    const l = buildLabel(base)
    expect(l.directions).toBe('Take 1 capsule daily.')
    expect(l.disclaimer).toBe(FDA_DISCLAIMER)
    expect(FDA_DISCLAIMER).toMatch(/^These statements have not been evaluated by the Food and Drug Administration/)
  })
  it('adds the iron poisoning warning only when iron is present', () => {
    expect(buildLabel(base).ironWarning).toBeNull()
    expect(buildLabel({ ...base, items: [{ id: 'iron', dose: 18 }] }).ironWarning).toBe(IRON_WARNING)
    expect(IRON_WARNING).toMatch(/children under 6/)
  })
  it('omits zero-dose items', () => {
    expect(buildLabel({ ...base, items: [{ id: 'iron', dose: 0 }] }).facts).toEqual([])
    expect(buildLabel({ ...base, items: [{ id: 'iron', dose: 0 }] }).ironWarning).toBeNull()
  })
  it('scales serving size, count and directions with capsules per day', () => {
    const l = buildLabel({ ...base, capsules: 2, when: 'with breakfast' })
    expect(l.front.count).toBe('60 capsules · Dietary Supplement')
    expect(l.servingSize).toBe('2 Capsules')
    expect(l.directions).toBe('Take 2 capsules daily with breakfast.')
  })
  it('keeps singular wording for one capsule', () => {
    const l = buildLabel(base)
    expect(l.servingSize).toBe('1 Capsule')
    expect(l.directions).toBe('Take 1 capsule daily.')
  })
})
