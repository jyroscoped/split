import { SUPPLEMENT_BY_ID } from './checkFormula'
import type { FoodRule, Item, Supplement } from './types'

export interface DailyPlan {
  /** when to take it; 'split' = ingredients want opposite ends of the day */
  timing: 'morning' | 'evening' | 'bedtime' | 'any' | 'split'
  food: FoodRule
  /** completes "Take N capsules ___" */
  phrase: string
  /** at most three short explanations */
  reasons: string[]
  /** what the ingredients are commonly taken for, grouped, in formula order */
  goals: { goal: string; ids: string[] }[]
}

const list = (ss: Supplement[]) => {
  const n = ss.map((s) => s.name)
  return n.length < 3 ? n.join(' and ') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`
}
const are = (ss: Supplement[]) => (ss.length === 1 ? 'is' : 'are')

/** Pure: derives a simple daily routine from each ingredient's timing and food data. */
export function dailyPlan(items: Item[]): DailyPlan {
  const ss = items.filter((i) => i.dose > 0 && SUPPLEMENT_BY_ID[i.id]).map((i) => SUPPLEMENT_BY_ID[i.id])
  const by = (pred: (s: Supplement) => boolean) => ss.filter(pred)
  const morning = by((s) => s.timing === 'morning')
  const night = by((s) => s.timing === 'evening' || s.timing === 'bedtime')
  const bedtime = by((s) => s.timing === 'bedtime')
  const fat = by((s) => s.withFood === 'fat')
  const food = by((s) => s.withFood === 'food')
  const empty = by((s) => s.withFood === 'empty')
  const reasons: string[] = []

  let timing: DailyPlan['timing'] = 'any'
  if (morning.length && night.length) {
    timing = 'split'
    reasons.push(`${list(morning)} belong${morning.length === 1 ? 's' : ''} in the morning, but ${list(night)} belong${night.length === 1 ? 's' : ''} at night. One capsule can't do both, so consider two formulas.`)
  } else if (bedtime.length) {
    timing = 'bedtime'
    reasons.push(`${list(bedtime)} ${are(bedtime)} best taken 30-60 minutes before bed.`)
  } else if (night.length) {
    timing = 'evening'
    reasons.push(`${list(night)} ${are(night)} usually taken in the evening.`)
  } else if (morning.length) {
    timing = 'morning'
    // empty-stomach morning ingredients (iron) get one combined line below
    const others = morning.filter((s) => s.withFood !== 'empty')
    if (others.length) reasons.push(`${list(others)} work${others.length === 1 ? 's' : ''} best earlier in the day.`)
  }

  const meal: FoodRule = fat.length ? 'fat' : food.length ? 'food' : empty.length ? 'empty' : null
  if (fat.length) reasons.push(`${list(fat)} ${are(fat)} fat-soluble, so a meal with some fat helps absorption.`)
  else if (food.length) reasons.push(`${list(food)} ${are(food)} easier on the stomach with food.`)
  if (empty.length) {
    const when = timing === 'morning' && empty.every((s) => s.timing === 'morning') ? 'in the morning ' : ''
    const best = `${list(empty)} absorb${empty.length === 1 ? 's' : ''} best ${when}on an empty stomach`
    const conflict = fat.length || food.length
    reasons.push(conflict ? `${best}, but the rest need food, so a light ${when ? 'breakfast' : 'meal'} is the compromise.` : `${best}.`)
  }

  const withMeal = meal === 'fat' || meal === 'food'
  const phrase =
    timing === 'split' ? 'at one time of day'
    : timing === 'bedtime' ? '30-60 minutes before bed'
    : timing === 'evening' ? (withMeal ? 'with dinner' : 'in the evening')
    : timing === 'morning' ? (withMeal ? 'with breakfast' : meal === 'empty' ? 'in the morning on an empty stomach' : 'in the morning')
    : withMeal ? 'with a meal' : meal === 'empty' ? 'on an empty stomach' : 'at the same time each day'

  const goals: DailyPlan['goals'] = []
  for (const s of ss) {
    const g = goals.find((x) => x.goal === s.goal)
    if (g) g.ids.push(s.id)
    else goals.push({ goal: s.goal, ids: [s.id] })
  }
  return { timing, food: meal, phrase, reasons: reasons.slice(0, 3), goals }
}
