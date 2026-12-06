import { describe, expect, it } from 'vitest'
import { solve } from './solver'
import type { CandyVector, Recipe, ShopItem, SolverInput } from './types'

// order: nut, gear, bolt, spring, stone
const v = (nut = 0, gear = 0, bolt = 0, spring = 0, stone = 0): CandyVector => [nut, gear, bolt, spring, stone]
const recipe = (id: string, i: CandyVector, o: CandyVector, limit = 0): Recipe => ({ id, in: i, out: o, limit, enabled: true })
const item = (id: string, cost: CandyVector, value = 1): ShopItem => ({ id, name: id, cost, value, enabled: true })
const noCustom = { enabled: false, nIn: 3, nOut: 1, limit: 0 }

const base = (over: Partial<SolverInput>): SolverInput => ({
  inventory: v(),
  capacity: 30,
  maxExchanges: 40,
  recipes: [],
  custom: noCustom,
  items: [],
  ...over,
})

/** Replays a plan from the start inventory and checks every step is legal. */
function replay(input: SolverInput, plan: ReturnType<typeof solve>['plan']) {
  let cur = input.inventory.slice()
  for (const s of plan) {
    const sIn = s.kind === 'buy' ? s.cost : s.in
    const sOut = s.kind === 'buy' ? v() : s.out
    sIn.forEach((n, t) => expect(cur[t]).toBeGreaterThanOrEqual(n))
    cur = cur.map((x, t) => x - sIn[t] + sOut[t])
    expect(s.after).toEqual(cur)
  }
  return cur
}

describe('solve', () => {
  it('buys an affordable item with zero exchanges', () => {
    const input = base({ inventory: v(0, 1, 0, 3), items: [item('armor', v(0, 1, 0, 3))] })
    const r = solve(input)
    expect(r.boughtItemIds).toEqual(['armor'])
    expect(r.exchanges).toBe(0)
    expect(r.items.armor).toMatchObject({ reachable: true, exchanges: 0 })
  })

  it('finds the exchange needed for an item', () => {
    const input = base({
      inventory: v(2, 0, 2),
      recipes: [recipe('r', v(2, 0, 2), v(0, 0, 0, 2, 2))],
      items: [item('x', v(0, 0, 0, 1, 1))],
    })
    const r = solve(input)
    expect(r.boughtItemIds).toEqual(['x'])
    expect(r.exchanges).toBe(1)
    replay(input, r.plan)
  })

  it('prefers higher total value over more items', () => {
    const input = base({
      inventory: v(2),
      items: [item('cheap1', v(1), 1), item('cheap2', v(1), 1), item('dear', v(2), 5)],
    })
    expect(solve(input).boughtItemIds).toEqual(['dear'])
  })

  it('respects recipe use limits', () => {
    const input = base({
      inventory: v(2),
      recipes: [recipe('r', v(1), v(0, 1), 1)],
      items: [item('x', v(0, 2))],
    })
    const r = solve(input)
    expect(r.items.x.reachable).toBe(false)
    expect(r.complete).toBe(true)
  })

  it('uses the any-to-any custom recipe', () => {
    const input = base({
      inventory: v(3),
      custom: { enabled: true, nIn: 3, nOut: 1, limit: 0 },
      items: [item('x', v(0, 0, 0, 0, 1))],
    })
    const r = solve(input)
    expect(r.boughtItemIds).toEqual(['x'])
    expect(r.plan[0]).toMatchObject({ kind: 'exchange', recipeId: 'custom', in: v(3), out: v(0, 0, 0, 0, 1) })
  })

  it('never exceeds cauldron capacity', () => {
    const input = base({
      inventory: v(2),
      capacity: 2,
      recipes: [recipe('grow', v(1), v(0, 2))],
      items: [item('x', v(0, 2))],
    })
    expect(solve(input).items.x.reachable).toBe(false)
  })

  it('goal: finds the shortest exchange path to the wanted candies', () => {
    const input = base({
      inventory: v(2, 0, 2),
      recipes: [recipe('r', v(2, 0, 2), v(0, 0, 0, 2, 2)), recipe('slow', v(1), v(0, 0, 0, 0, 1))],
      goal: v(0, 0, 0, 1, 2),
    })
    const g = solve(input).goal!
    expect(g).toMatchObject({ reachable: true, exchanges: 1, missing: v(), complete: true })
    replay(input, g.path)
  })

  it('goal: when unreachable, returns the closest state and what is still missing', () => {
    const input = base({
      inventory: v(4),
      recipes: [recipe('r', v(2), v(0, 1))],
      goal: v(0, 3),
    })
    const g = solve(input).goal!
    expect(g.reachable).toBe(false)
    expect(g.exchanges).toBe(2)
    expect(g.missing).toEqual(v(0, 1))
    expect(replay(input, g.path)).toEqual(v(0, 2))
    // trade-offs: each extra missing candy saves an exchange
    expect(g.options.map((o) => [o.exchanges, o.missing[1]])).toEqual([
      [2, 1],
      [1, 2],
      [0, 3],
    ])
    g.options.forEach((o) => replay(input, o.path))
  })

  it('goal: no exchanges needed when candies already cover it', () => {
    const g = solve(base({ inventory: v(1, 1), goal: v(1) })).goal!
    expect(g).toMatchObject({ reachable: true, exchanges: 0, path: [] })
  })

  it('solves the screenshot week: armor + firestarter, Ire unreachable', () => {
    const input = base({
      inventory: v(3, 1, 2, 4, 0),
      recipes: [
        recipe('r1', v(0, 0, 0, 2, 2), v(1, 0, 3)),
        recipe('r2', v(0, 0, 2, 2), v(4)),
        recipe('r3', v(2, 0, 0, 0, 1), v(0, 4)),
        recipe('r4', v(2, 0, 2), v(0, 0, 0, 2, 2)),
      ],
      custom: { enabled: true, nIn: 3, nOut: 1, limit: 0 },
      items: [item('armor', v(0, 1, 0, 3)), item('ire', v(2, 3, 4, 0, 3)), item('fire', v(1, 1, 0, 1, 1))],
    })
    const r = solve(input)
    expect(r.complete).toBe(true)
    expect(r.boughtItemIds.sort()).toEqual(['armor', 'fire'])
    expect(r.items.ire.reachable).toBe(false)
    replay(input, r.plan)
    // per-item paths are valid on their own
    replay(input, r.items.fire.path!)
  })

  it('falls back to string keys when the state space does not fit a safe integer', () => {
    // capacity 5000 and limits of 1000 make the mixed-radix key exceed 2^53
    const input = base({
      inventory: v(2, 0, 2),
      capacity: 5000,
      recipes: [recipe('r', v(2, 0, 2), v(0, 0, 0, 2, 2), 1000), recipe('s', v(0, 0, 0, 1, 1), v(0, 1), 1000)],
      items: [item('x', v(0, 1, 0, 1, 1))],
    })
    const r = solve(input)
    expect(r.boughtItemIds).toEqual(['x'])
    expect(r.exchanges).toBe(2)
    replay(input, r.plan)
  })

  it('respects recipe limits with numeric keys', () => {
    const input = base({
      inventory: v(4),
      recipes: [recipe('r', v(1), v(0, 1), 2)],
      items: [item('x', v(0, 3))],
    })
    const r = solve(input)
    expect(r.items.x.reachable).toBe(false)
    expect(r.complete).toBe(true)
  })
})
