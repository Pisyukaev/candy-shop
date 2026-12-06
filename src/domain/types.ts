/** Candy counts, indexed by candy type (see CANDY_TYPES). */
export type CandyVector = number[]

export interface Recipe {
  id: string
  in: CandyVector
  out: CandyVector
  /** How many more times the recipe can be used; 0 = unlimited. */
  limit: number
  enabled: boolean
}

/** "Свой рецепт": N identical candies of any type → M candies of any other type. */
export interface CustomRecipe {
  enabled: boolean
  nIn: number
  nOut: number
  limit: number
}

/** One of the (up to 3) items the player wants — only its price in candies matters. */
export interface WantedItem {
  id: string
  name: string
  cost: CandyVector
}

/** Item as the solver sees it. */
export interface ShopItem {
  id: string
  name: string
  cost: CandyVector
  /** How much the player wants it (the priority item weighs much more). */
  value: number
  enabled: boolean
}

export const ITEM_SLOTS = 3

export interface AppState {
  version: 2
  inventory: CandyVector
  capacity: number
  maxExchanges: number
  autoSolve: boolean
  recipes: Recipe[]
  custom: CustomRecipe
  /** Always ITEM_SLOTS entries; an item with an empty cost is ignored. */
  items: WantedItem[]
  /** Item to collect first; its shortest path is searched separately. */
  priorityId: string | null
}

/** Data passed to the solver (plain, serialisable — safe to send to a Worker). */
export interface SolverInput {
  inventory: CandyVector
  capacity: number
  maxExchanges: number
  recipes: Recipe[]
  custom: CustomRecipe
  items: ShopItem[]
  /** Candies the player wants to collect (e.g. the price of an arcana). */
  goal?: CandyVector
  maxStates?: number
}

export interface GoalResult {
  /** true when the goal can be fully collected. */
  reachable: boolean
  exchanges: number
  /** Candies still missing at the end of `path` (all zeros when reachable). */
  missing: CandyVector
  path: PlanStep[]
  /** false when the search was cut by a limit — a better path might exist. */
  complete: boolean
  /** Shorter alternatives that leave more candies missing (first = best result above). */
  options: GoalOption[]
}

export interface GoalOption {
  missing: CandyVector
  exchanges: number
  path: PlanStep[]
}

export type PlanStep =
  | {
      kind: 'exchange'
      /** Recipe id, or 'custom' for «Свой рецепт». */
      recipeId: string
      in: CandyVector
      out: CandyVector
      after: CandyVector
    }
  | {
      kind: 'buy'
      itemId: string
      cost: CandyVector
      after: CandyVector
    }

export interface ItemReachability {
  reachable: boolean
  /** Minimal number of exchanges needed before the item can be bought. */
  exchanges?: number
  path?: PlanStep[]
}

export interface SolverResult {
  plan: PlanStep[]
  boughtItemIds: string[]
  totalValue: number
  exchanges: number
  leftover: CandyVector
  items: Record<string, ItemReachability>
  goal?: GoalResult
  /** false when the search hit the exchange or state limit before exploring everything. */
  complete: boolean
  states: number
  ms: number
}
