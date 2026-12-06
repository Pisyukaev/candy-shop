import type { CandyVector, GoalOption, PlanStep, SolverInput, SolverResult, ItemReachability } from './types'

/*
 * Exhaustive search over game states.
 *   state = (candy counts, bitmask of bought items, uses of limited recipes)
 * Transitions: an exchange (costs 1) or buying an item (costs 0).
 * States are processed in buckets by number of exchanges (0-1 BFS), so every
 * state is reached with the minimal number of exchanges.
 * Best plan: max total item value → fewest exchanges → most leftover candies → fewest purchases.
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
}

interface Node {
  c: CandyVector
  m: number
  u: number[]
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
    actions.push({ kind: 'exchange', in: r.in, out: r.out, limitIdx, recipeId: r.id })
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
        actions.push({ kind: 'exchange', in: i, out: o, limitIdx, recipeId: 'custom' })
      }
  }

  const targets = input.items.filter((it) => it.enabled && sum(it.cost) > 0).slice(0, 20)
  targets.forEach((it, j) =>
    actions.push({ kind: 'buy', in: it.cost, out: Array(K).fill(0), limitIdx: -1, itemId: it.id, bit: 1 << j }),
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

  const key = (c: CandyVector, m: number, u: number[]) => `${c.join(',')}|${m}|${u.join(',')}`
  const nodes: Node[] = []
  const index = new Map<string, number>()
  const buckets: number[][] = [[]]

  /** Add or improve a state; returns node index or -1 if nothing changed. */
  const add = (c: CandyVector, m: number, u: number[], d: number, parent: number, action: number): number => {
    const k = key(c, m, u)
    const ex = index.get(k)
    if (ex !== undefined) {
      const n = nodes[ex]
      if (n.d <= d) return -1
      n.d = d
      n.parent = parent
      n.action = action
      return ex
    }
    nodes.push({ c, m, u, d, parent, action, done: false })
    index.set(k, nodes.length - 1)
    return nodes.length - 1
  }

  buckets[0].push(add(input.inventory.slice(), 0, limits.map(() => 0), 0, -1, -1))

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
        let ok = true
        for (let t = 0; t < K; t++)
          if (n.c[t] < A.in[t]) {
            ok = false
            break
          }
        if (!ok) continue
        const c = n.c.map((x, t) => x - A.in[t] + A.out[t])
        if (sum(c) > cap) continue
        const u = A.limitIdx >= 0 ? n.u.map((x, i) => (i === A.limitIdx ? x + 1 : x)) : n.u
        const m = A.kind === 'buy' ? n.m | A.bit! : n.m
        const nd = A.kind === 'exchange' ? d + 1 : d
        if (nd > input.maxExchanges) {
          if (!index.has(key(c, m, u))) complete = false
          continue
        }
        const nid = add(c, m, u, nd, id, ai)
        if (nid < 0) continue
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
