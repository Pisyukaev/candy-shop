import type { CandyVector, GoalOption, PlanStep, SolverInput, SolverResult, ItemReachability } from './types'

/*
 * Exhaustive search over game states.
 *   state = (candy counts, bitmask of bought items, uses of limited recipes)
 * Transitions: an exchange (costs 1) or buying an item (costs 0).
 * States are processed in buckets by number of exchanges (0-1 BFS), so every
 * state is reached with the minimal number of exchanges.
 * Best plan: max total item value → fewest exchanges → most leftover candies → fewest purchases.
 *
 * Speed: a state is keyed by one integer — a mixed-radix number made of the candy counts,
 * the purchase mask and the recipe uses. Every action shifts that number by a constant, so
 * a neighbour's key is `key + action.delta` and its arrays are only built when the state is new.
 */

interface Action {
  kind: 'exchange' | 'buy'
  in: CandyVector
  out: CandyVector
  /** index into `limits`, or -1 when unlimited */
  limitIdx: number
  recipeId?: string
  itemId?: string
  bit?: number
  /** Change of the state key (numeric keys only). */
  delta: number
  /** Change of the total number of candies. */
  sumDelta: number
}

interface Node {
  c: CandyVector
  /** total of `c` */
  s: number
  m: number
  u: number[]
  /** state key */
  k: number | string
  d: number
  parent: number
  action: number
  done: boolean
}

const DEFAULT_MAX_STATES = 1_500_000

export function solve(input: SolverInput): SolverResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const K = input.inventory.length
  const sum = (v: CandyVector) => v.reduce((a, b) => a + b, 0)
  const cap = Math.max(input.capacity, sum(input.inventory))
  const maxStates = input.maxStates ?? DEFAULT_MAX_STATES

  const limits: number[] = []
  const actions: Action[] = []

  for (const r of input.recipes) {
    if (!r.enabled || (sum(r.in) === 0 && sum(r.out) === 0)) continue
    let limitIdx = -1
    if (r.limit > 0) {
      limitIdx = limits.length
      limits.push(r.limit)
    }
    actions.push({ kind: 'exchange', in: r.in, out: r.out, limitIdx, recipeId: r.id, delta: 0, sumDelta: 0 })
  }

  const cr = input.custom
  if (cr.enabled && cr.nIn > 0 && cr.nOut > 0) {
    let limitIdx = -1
    if (cr.limit > 0) {
      limitIdx = limits.length
      limits.push(cr.limit)
    }
    for (let a = 0; a < K; a++)
      for (let b = 0; b < K; b++) {
        if (a === b) continue
        const i = Array(K).fill(0)
        const o = Array(K).fill(0)
        i[a] = cr.nIn
        o[b] = cr.nOut
        actions.push({ kind: 'exchange', in: i, out: o, limitIdx, recipeId: 'custom', delta: 0, sumDelta: 0 })
      }
  }

  const targets = input.items.filter((it) => it.enabled && sum(it.cost) > 0).slice(0, 20)
  targets.forEach((it, j) =>
    actions.push({ kind: 'buy', in: it.cost, out: Array(K).fill(0), limitIdx: -1, itemId: it.id, bit: 1 << j, delta: 0, sumDelta: 0 }),
  )
  const maskValue = (m: number) => targets.reduce((v, it, j) => (m & (1 << j) ? v + it.value : v), 0)
  const popcount = (m: number) => {
    let c = 0
    while (m) {
      c += m & 1
      m >>>= 1
    }
    return c
  }

  // Mixed-radix digits: each candy count ∈ [0, cap], purchase mask ∈ [0, 2^targets), uses of limit i ∈ [0, limits[i]].
  const candyW: number[] = []
  let radix = 1
  for (let t = 0; t < K; t++) {
    candyW.push(radix)
    radix *= cap + 1
  }
  const maskW = radix
  radix *= 2 ** targets.length
  const useW = limits.map((l) => {
    const w = radix
    radix *= l + 1
    return w
  })
  /** Huge inventories or many limited recipes don't fit a safe integer — fall back to string keys. */
  const numeric = radix <= Number.MAX_SAFE_INTEGER
  for (const A of actions) {
    A.sumDelta = sum(A.out) - sum(A.in)
    if (!numeric) continue
    let delta = 0
    for (let t = 0; t < K; t++) delta += (A.out[t] - A.in[t]) * candyW[t]
    if (A.bit) delta += A.bit * maskW
    if (A.limitIdx >= 0) delta += useW[A.limitIdx]
    A.delta = delta
  }
  const fullKey = (c: CandyVector, m: number, u: number[]): number | string => {
    if (!numeric) return `${c.join(',')}|${m}|${u.join(',')}`
    let k = m * maskW
    for (let t = 0; t < K; t++) k += c[t] * candyW[t]
    for (let i = 0; i < u.length; i++) k += u[i] * useW[i]
    return k
  }

  const nodes: Node[] = []
  const index = new Map<number | string, number>()
  const buckets: number[][] = [[]]

  const start = input.inventory.slice()
  const startUses = limits.map(() => 0)
  nodes.push({ c: start, s: sum(start), m: 0, u: startUses, k: fullKey(start, 0, startUses), d: 0, parent: -1, action: -1, done: false })
  index.set(nodes[0].k, 0)
  buckets[0].push(0)

  let complete = true
  let best = -1
  let bestScore: number[] = []
  const firstWithItem = new Map<string, number>()
  const better = (a: number[], b: number[]) => {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]
    return false
  }

  const goal = input.goal && sum(input.goal) > 0 ? input.goal : null
  let goalBest = -1
  let goalScore: number[] = []
  const goalByMiss = new Map<number, number>()

  outer: for (let d = 0; d < buckets.length; d++) {
    const bucket = buckets[d]
    for (let q = 0; q < bucket.length; q++) {
      const id = bucket[q]
      const n = nodes[id]
      if (n.d !== d || n.done) continue
      n.done = true

      const score = [maskValue(n.m), -n.d, sum(n.c), -popcount(n.m)]
      if (best < 0 || better(score, bestScore)) {
        best = id
        bestScore = score
      }
      targets.forEach((it, j) => {
        if (n.m & (1 << j) && !firstWithItem.has(it.id)) firstWithItem.set(it.id, id)
      })
      // Goal: the exchange-only state closest to the wanted candies
      // (fewest missing → fewest exchanges → most candies left).
      if (goal && n.m === 0) {
        let miss = 0
        for (let t = 0; t < K; t++) miss += Math.max(0, goal[t] - n.c[t])
        const gs = [-miss, -n.d, sum(n.c)]
        if (goalBest < 0 || better(gs, goalScore)) {
          goalBest = id
          goalScore = gs
        }
        // fewest exchanges for each "missing" level (BFS order ⇒ first seen has min exchanges)
        const prev = goalByMiss.get(miss)
        if (prev === undefined || (nodes[prev].d === n.d && sum(nodes[prev].c) < sum(n.c))) goalByMiss.set(miss, id)
      }

      for (let ai = 0; ai < actions.length; ai++) {
        const A = actions[ai]
        if (A.kind === 'buy' && n.m & A.bit!) continue
        if (A.limitIdx >= 0 && n.u[A.limitIdx] >= limits[A.limitIdx]) continue
        if (n.s + A.sumDelta > cap) continue
        let ok = true
        for (let t = 0; t < K; t++)
          if (n.c[t] < A.in[t]) {
            ok = false
            break
          }
        if (!ok) continue
        const nd = A.kind === 'exchange' ? d + 1 : d
        const m = A.kind === 'buy' ? n.m | A.bit! : n.m
        // numeric keys: look the neighbour up before building its arrays
        let c: CandyVector | null = null
        let u: number[] | null = null
        let k: number | string
        if (numeric) k = (n.k as number) + A.delta
        else {
          c = n.c.map((x, t) => x - A.in[t] + A.out[t])
          u = A.limitIdx >= 0 ? n.u.map((x, i) => (i === A.limitIdx ? x + 1 : x)) : n.u
          k = fullKey(c, m, u)
        }
        const ex = index.get(k)
        if (nd > input.maxExchanges) {
          if (ex === undefined) complete = false
          continue
        }
        let nid: number
        if (ex !== undefined) {
          const e = nodes[ex]
          if (e.d <= nd) continue
          e.d = nd
          e.parent = id
          e.action = ai
          nid = ex
        } else {
          c ??= n.c.map((x, t) => x - A.in[t] + A.out[t])
          u ??= A.limitIdx >= 0 ? n.u.map((x, i) => (i === A.limitIdx ? x + 1 : x)) : n.u
          nid = nodes.length
          nodes.push({ c, s: n.s + A.sumDelta, m, u, k, d: nd, parent: id, action: ai, done: false })
          index.set(k, nid)
        }
        while (buckets.length <= nd) buckets.push([])
        buckets[nd].push(nid)
      }
      if (nodes.length > maxStates) {
        complete = false
        break outer
      }
    }
  }

  const toStep = (a: Action, after: CandyVector): PlanStep =>
    a.kind === 'buy'
      ? { kind: 'buy', itemId: a.itemId!, cost: a.in, after }
      : { kind: 'exchange', recipeId: a.recipeId!, in: a.in, out: a.out, after }

  const pathTo = (id: number): PlanStep[] => {
    const steps: PlanStep[] = []
    while (id >= 0 && nodes[id].parent >= 0) {
      const n = nodes[id]
      steps.push(toStep(actions[n.action], n.c))
      id = n.parent
    }
    return steps.reverse()
  }

  // Per item: shortest path that ends right after buying it (other purchases dropped).
  const items: Record<string, ItemReachability> = {}
  for (const it of input.items) {
    const id = firstWithItem.get(it.id)
    if (id === undefined) {
      items[it.id] = { reachable: false }
      continue
    }
    const full = pathTo(id)
    const cut = full.findIndex((s) => s.kind === 'buy' && s.itemId === it.id)
    // replay only exchanges + this purchase so "after" vectors stay correct
    let cur = input.inventory.slice()
    const path: PlanStep[] = []
    for (const s of full.slice(0, cut + 1)) {
      if (s.kind === 'buy' && s.itemId !== it.id) continue
      const sIn = s.kind === 'buy' ? s.cost : s.in
      const sOut = s.kind === 'buy' ? Array(K).fill(0) : s.out
      cur = cur.map((x, t) => x - sIn[t] + sOut[t])
      path.push({ ...s, after: cur })
    }
    items[it.id] = { reachable: true, exchanges: nodes[id].d, path }
  }

  /** Trade-offs: each option misses more candies but needs strictly fewer exchanges than the previous one. */
  const goalOptions = (): GoalOption[] => {
    const out: GoalOption[] = []
    let minD = Infinity
    for (const miss of [...goalByMiss.keys()].sort((a, b) => a - b)) {
      const n = nodes[goalByMiss.get(miss)!]
      if (n.d >= minD) continue
      minD = n.d
      out.push({ missing: goal!.map((g, t) => Math.max(0, g - n.c[t])), exchanges: n.d, path: pathTo(goalByMiss.get(miss)!) })
    }
    return out
  }

  const plan = best >= 0 ? pathTo(best) : []
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now()
  return {
    plan,
    boughtItemIds: plan.flatMap((s) => (s.kind === 'buy' ? [s.itemId] : [])),
    totalValue: bestScore[0] ?? 0,
    exchanges: best >= 0 ? nodes[best].d : 0,
    leftover: best >= 0 ? nodes[best].c : input.inventory.slice(),
    items,
    goal:
      goal && goalBest >= 0
        ? {
            reachable: goalScore[0] === 0,
            exchanges: nodes[goalBest].d,
            missing: goal.map((g, t) => Math.max(0, g - nodes[goalBest].c[t])),
            path: pathTo(goalBest),
            complete,
            options: goalOptions(),
          }
        : undefined,
    complete,
    states: nodes.length,
    ms: Math.round(t1 - t0),
  }
}
