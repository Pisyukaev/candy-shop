import nut from '../assets/candies/nut.png'
import gear from '../assets/candies/gear.png'
import bolt from '../assets/candies/bolt.png'
import spring from '../assets/candies/spring.png'
import stone from '../assets/candies/stone.png'
import type { CandyVector } from './types'

export interface CandyType {
  id: string
  name: string
  icon: string
}

/** Order matters: every CandyVector is indexed by this list. */
export const CANDY_TYPES: readonly CandyType[] = [
  { id: 'nut', name: 'Гайка', icon: nut },
  { id: 'gear', name: 'Шестерёнка', icon: gear },
  { id: 'bolt', name: 'Болт', icon: bolt },
  { id: 'spring', name: 'Пружина', icon: spring },
  { id: 'stone', name: 'Камень', icon: stone },
]

export const K = CANDY_TYPES.length

export const zeros = (): CandyVector => Array(K).fill(0)
export const total = (v: CandyVector): number => v.reduce((a, b) => a + b, 0)
export const covers = (have: CandyVector, need: CandyVector): boolean => need.every((n, t) => (have[t] ?? 0) >= n)
export const deficit = (have: CandyVector, need: CandyVector): CandyVector => need.map((n, t) => Math.max(0, n - (have[t] ?? 0)))

/** Build a vector from { nut: 2, bolt: 1 }. */
export function vec(counts: Partial<Record<string, number>>): CandyVector {
  return CANDY_TYPES.map((c) => counts[c.id] ?? 0)
}
