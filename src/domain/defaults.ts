import { vec } from './candies'
import { ITEM_SLOTS, type AppState, type WantedItem } from './types'

/** «Свой рецепт» in the game is always 3 identical candies → 1 candy of another type. */
export const CUSTOM_IN = 3
export const CUSTOM_OUT = 1

export const uid = (): string => Math.random().toString(36).slice(2, 10)

/** An empty name is shown as "Item N" in the current language. */
export const emptyItem = (): WantedItem => ({ id: uid(), name: '', cost: vec({}) })

/** Week of the screenshot the app was built from. */
export function defaultState(): AppState {
  const items: WantedItem[] = [
    { id: uid(), name: 'Anointed Armor of Ruination', cost: vec({ gear: 1, spring: 3 }) },
    { id: uid(), name: "Maraxiform's Ire", cost: vec({ nut: 2, gear: 3, stone: 3, bolt: 4 }) },
    { id: uid(), name: 'Firestarter', cost: vec({ nut: 1, gear: 1, stone: 1, spring: 1 }) },
  ].slice(0, ITEM_SLOTS)
  return {
    version: 2,
    inventory: vec({ nut: 3, gear: 1, bolt: 2, spring: 4 }),
    capacity: 30,
    maxExchanges: 40,
    autoSolve: true,
    recipes: [
      { id: uid(), in: vec({ stone: 2, spring: 2 }), out: vec({ nut: 1, bolt: 3 }), limit: 0, enabled: true },
      { id: uid(), in: vec({ bolt: 2, spring: 2 }), out: vec({ nut: 4 }), limit: 0, enabled: true },
      { id: uid(), in: vec({ nut: 2, stone: 1 }), out: vec({ gear: 4 }), limit: 0, enabled: true },
      { id: uid(), in: vec({ nut: 2, bolt: 2 }), out: vec({ stone: 2, spring: 2 }), limit: 0, enabled: true },
    ],
    custom: { enabled: true, nIn: CUSTOM_IN, nOut: CUSTOM_OUT, limit: 0 },
    items,
    priorityId: null,
  }
}
