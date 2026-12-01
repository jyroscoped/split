export type Level = 'error' | 'warn' | 'info'
export type Unit = 'mg' | 'mcg'
export type Timing = 'morning' | 'evening' | 'bedtime' | 'any'
export type FoodRule = 'fat' | 'food' | 'empty' | null

export interface Supplement {
  id: string
  name: string
  unit: Unit
  default: number
  min: number
  max: number
  step: number
  /** Tolerable upper intake level for adults, in `unit`. null = none established. */
  ul: number | null
  /** FDA Daily Value in `unit`. null = not established. */
  dv: number | null
  /** Multiplier for label units (e.g. folic acid -> mcg DFE). */
  dvFactor?: number
  /** mg of ingredient powder per mg of active nutrient (salts, carriers, triturations). */
  massFactor: number
  form: string
  ulNote?: string
  /** best time of day, if it matters */
  timing: Timing
  /** food guidance: fat-soluble, gentler with food, or best on an empty stomach */
  withFood: FoodRule
  /** what it's commonly taken for (not a health claim) */
  goal: string
  color: string
  source: string
}

export interface Source { label: string; url: string }
interface RuleBase {
  level: Level
  title: string
  msg: string
  fix?: string
  source?: Source
}
/** `minA`: only fires when ingredient a is at least this dose (dose-dependent interactions). */
export interface PairRule extends RuleBase { type: 'pair'; a: string; b: string; minA?: number }
export interface WithoutRule extends RuleBase { type: 'without'; a: string; minA: number; missing: string }
export interface SingleRule extends RuleBase { type: 'single'; a: string; minA?: number; aboveA?: number }
export type Rule = PairRule | WithoutRule | SingleRule

export interface Item { id: string; dose: number }

export type AlertKind = 'ul' | 'pair' | 'without' | 'single' | 'capacity'
export interface Alert {
  key: string
  kind: AlertKind
  level: Level
  title: string
  msg: string
  fix?: string
  /** where the claim comes from */
  source?: Source
  /** ingredient ids this alert is about (used to pulse bands) */
  ids: string[]
}

export interface Part { id: string; mg: number; share: number }

export interface FormulaResult {
  alerts: Alert[]
  score: number
  totalMg: number
  capacityMg: number
  capsules: number
  /** fewest capsules/day that fit the powder */
  capsulesNeeded: number
  /** fill of each capsule: totalMg / capacityMg, unclamped */
  fill: number
  parts: Part[]
}
