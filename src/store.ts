import { reactive, ref, watch } from 'vue'
import { K, total, zeros } from './domain/candies'
import { defaultState, emptyItem, uid } from './domain/defaults'
import { ITEM_SLOTS, type AppState, type CandyVector, type PlanStep, type SolverInput, type WantedItem } from './domain/types'

const STORAGE_KEY = 'dark-carnival-candy/state'

const isVector = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length === K && v.every((n) => Number.isInteger(n) && n >= 0)

/** Validate untrusted JSON (localStorage or a shared link); returns null if it doesn't fit. */
export function parseState(raw: unknown): AppState | null {
  // version 1 had a free list of shop items (with images/values) — migrate the first ITEM_SLOTS of them
  const s = raw as (Omit<Partial<AppState>, 'version'> & { version?: number }) | null
  if (!s || (s.version !== 1 && s.version !== 2) || !isVector(s.inventory)) return null
  if (!Array.isArray(s.recipes) || !Array.isArray(s.items) || !s.custom) return null
  if (!s.recipes.every((r) => isVector(r.in) && isVector(r.out))) return null
  if (!s.items.every((i) => isVector(i.cost) && typeof i.name === 'string')) return null
  const items: WantedItem[] = s.items
    .slice(0, ITEM_SLOTS)
    // "Предмет 1" placeholders of older versions become empty: shown as "Item N" in the current language
    .map((i) => ({ id: i.id || uid(), name: /^Предмет \d+$/.test(i.name) ? '' : i.name, cost: i.cost }))
  while (items.length < ITEM_SLOTS) items.push(emptyItem())
  const priorityId = items.some((i) => i.id === s.priorityId) ? (s.priorityId as string) : null
  return {
    version: 2,
    inventory: s.inventory,
    capacity: Number(s.capacity) || 30,
    maxExchanges: Number(s.maxExchanges) || 40,
    autoSolve: s.autoSolve !== false,
    recipes: s.recipes.map((r) => ({ id: r.id || uid(), in: r.in, out: r.out, limit: Number(r.limit) || 0, enabled: r.enabled !== false })),
    custom: {
      ...defaultState().custom,
      enabled: s.custom.enabled !== false,
      limit: Number(s.custom.limit) || 0,
    },
    items,
    priorityId,
  }
}

/** true when the browser already had the user's own data (opening a shared link should then ask first). */
export let hadSavedState = false

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? parseState(JSON.parse(raw)) : null
    if (parsed) {
      hadSavedState = true
      return parsed
    }
  } catch {
    /* storage unavailable or corrupt */
  }
  return defaultState()
}

export const state = reactive<AppState>(load())

watch(
  state,
  (s) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
    } catch {
      /* ignore quota / privacy mode */
    }
  },
  { deep: true },
)

export function replaceState(next: AppState) {
  Object.assign(state, next)
}

// ---------- undo ----------
/** What an undoable change was; the "Undo" toast names it. */
export type UndoKind = 'step' | 'buy' | 'screenshot' | 'reset' | 'clear' | 'shared'
const UNDO_DEPTH = 30
const undoStack: { kind: UndoKind; snapshot: string }[] = []
/** Latest undoable change (null = nothing to undo); `undoSeq` grows on every new one so the toast can re-show. */
export const lastUndo = ref<UndoKind | null>(null)
export const undoSeq = ref(0)

/** Remember the state before a change the player may want to take back. */
export function checkpoint(kind: UndoKind) {
  undoStack.push({ kind, snapshot: JSON.stringify(state) })
  if (undoStack.length > UNDO_DEPTH) undoStack.shift()
  lastUndo.value = kind
  undoSeq.value++
}

/** Restore the state saved by the latest checkpoint; returns false when there is nothing to undo. */
export function undo(): boolean {
  const entry = undoStack.pop()
  if (!entry) return false
  replaceState(JSON.parse(entry.snapshot) as AppState)
  lastUndo.value = undoStack.at(-1)?.kind ?? null
  return true
}

export function resetState() {
  checkpoint('reset')
  replaceState(defaultState())
}

export function addRecipe() {
  state.recipes.push({ id: uid(), in: zeros(), out: zeros(), limit: 0, enabled: true })
}

export const priorityItem = () => state.items.find((i) => i.id === state.priorityId && total(i.cost) > 0) ?? null

/** Value the priority item so much that any plan containing it beats every plan without it. */
export const PRIORITY_VALUE = 1000

/** Plain snapshot for the solver worker (reactive proxies can't be posted). */
export function solverInput(): SolverInput {
  const prio = priorityItem()
  return JSON.parse(
    JSON.stringify({
      inventory: state.inventory,
      capacity: state.capacity,
      maxExchanges: state.maxExchanges,
      recipes: state.recipes,
      custom: state.custom,
      items: state.items.map((i) => ({
        ...i,
        value: i.id === prio?.id ? PRIORITY_VALUE : 1,
        enabled: total(i.cost) > 0,
      })),
      goal: prio?.cost,
    }),
  )
}

/** The player performed this step in the game: update inventory and remaining uses. */
export function applyStep(step: PlanStep) {
  checkpoint(step.kind === 'buy' ? 'buy' : 'step')
  const sIn = step.kind === 'buy' ? step.cost : step.in
  const sOut = step.kind === 'buy' ? zeros() : step.out
  state.inventory = state.inventory.map((n, t) => n - sIn[t] + sOut[t])
  if (state.inventory.some((n) => n < 0)) state.inventory = state.inventory.map((n) => Math.max(0, n))
  if (step.kind === 'exchange') {
    const limited = step.recipeId === 'custom' ? state.custom : state.recipes.find((r) => r.id === step.recipeId)
    if (limited && limited.limit > 0) {
      limited.limit -= 1
      // limit 0 means "unlimited", so an exhausted recipe is switched off instead
      if (limited.limit === 0) limited.enabled = false
    }
  } else {
    // obtained: free the slot for the next item
    const item = state.items.find((i) => i.id === step.itemId)
    if (item) item.cost = zeros()
    if (state.priorityId === step.itemId) state.priorityId = null
  }
  state.capacity = Math.max(state.capacity, total(state.inventory))
}

export interface ScreenshotData {
  inventory?: CandyVector
  recipes?: { in: CandyVector; out: CandyVector }[]
  /** Item prices left to right, as in the shop. */
  items?: CandyVector[]
  /** Item names read from the screenshot, same order as `items`; empty = not read. */
  names?: string[]
}

const sameVector = (a: CandyVector, b: CandyVector) => a.every((n, t) => n === b[t])

/** Put what was read from a screenshot of the shop into the calculator. */
export function applyScreenshot(data: ScreenshotData) {
  checkpoint('screenshot')
  if (data.inventory) {
    state.inventory = data.inventory.slice()
    state.capacity = Math.max(state.capacity, total(state.inventory))
  }
  if (data.recipes) {
    state.recipes = data.recipes.map((r) => ({ id: uid(), in: r.in.slice(), out: r.out.slice(), limit: 0, enabled: true }))
  }
  if (data.items) {
    state.items = Array.from({ length: ITEM_SLOTS }, (_, i) => {
      const old = state.items[i]
      const cost = data.items![i]?.slice() ?? zeros()
      const name = data.names?.[i]?.trim()
      // the same price (and name, if it was read) most likely means the same item — keep it and its priority
      if (old && sameVector(old.cost, cost) && (!name || name === old.name)) return old
      return { ...emptyItem(), cost, ...(name ? { name } : {}) }
    })
    if (!state.items.some((i) => i.id === state.priorityId)) state.priorityId = null
  }
}
