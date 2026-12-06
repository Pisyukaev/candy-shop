import { describe, expect, it } from 'vitest'
import { applyStep, checkpoint, lastUndo, parseState, PRIORITY_VALUE, replaceState, resetState, solverInput, state, undo } from './store'
import { defaultState } from './domain/defaults'
import { solve } from './domain/solver'

describe('store', () => {
  it('migrates a v1 save (free item list) into 3 slots', () => {
    const v1 = {
      ...defaultState(),
      version: 1,
      items: [{ id: 'a', name: 'Аркана', cost: [1, 0, 0, 0, 0], value: 5, enabled: true, image: 'x' }],
      goal: { name: 'old', cost: [0, 0, 0, 0, 0] },
    }
    const s = parseState(v1)!
    expect(s.version).toBe(2)
    expect(s.items).toHaveLength(3)
    expect(s.items[0]).toEqual({ id: 'a', name: 'Аркана', cost: [1, 0, 0, 0, 0] })
    expect(s.priorityId).toBeNull()
    expect('goal' in s).toBe(false)
  })

  it('drops old "Предмет N" placeholder names so they follow the language', () => {
    const old = defaultState()
    old.items[0].name = 'Предмет 1'
    old.items[1].name = 'Предмет с именем'
    const s = parseState(old)!
    expect(s.items.map((i) => i.name)).toEqual(['', 'Предмет с именем', old.items[2].name])
  })

  it('rejects junk', () => {
    expect(parseState({ version: 2, inventory: 'x' })).toBeNull()
    expect(parseState(null)).toBeNull()
  })

  it('priority item wins over two cheaper items and becomes the goal', () => {
    replaceState(defaultState())
    state.inventory = [2, 0, 0, 0, 0]
    state.recipes = []
    state.custom.enabled = false
    state.items[0].cost = [1, 0, 0, 0, 0]
    state.items[1].cost = [1, 0, 0, 0, 0]
    state.items[2].cost = [2, 0, 0, 0, 0]
    expect(solve(solverInput()).boughtItemIds).toHaveLength(2)

    state.priorityId = state.items[2].id
    const input = solverInput()
    expect(input.items[2].value).toBe(PRIORITY_VALUE)
    expect(input.goal).toEqual([2, 0, 0, 0, 0])
    expect(solve(input).boughtItemIds).toEqual([state.items[2].id])
  })

  it('undoes a bought item: candies, slot price and priority come back', () => {
    while (undo());
    replaceState(defaultState())
    state.inventory = [3, 0, 0, 0, 0]
    state.items[0].cost = [2, 0, 0, 0, 0]
    state.priorityId = state.items[0].id
    applyStep({ kind: 'buy', itemId: state.items[0].id, cost: [2, 0, 0, 0, 0], after: [] })
    expect(state.inventory).toEqual([1, 0, 0, 0, 0])
    expect(state.priorityId).toBeNull()
    expect(lastUndo.value).toBe('buy')

    expect(undo()).toBe(true)
    expect(state.inventory).toEqual([3, 0, 0, 0, 0])
    expect(state.items[0].cost).toEqual([2, 0, 0, 0, 0])
    expect(state.priorityId).toBe(state.items[0].id)
    expect(lastUndo.value).toBeNull()
    expect(undo()).toBe(false)
  })

  it('undoes an exhausted limited recipe and steps in reverse order', () => {
    while (undo());
    replaceState(defaultState())
    state.inventory = [2, 0, 0, 0, 0]
    state.recipes = [{ id: 'r', in: [1, 0, 0, 0, 0], out: [0, 1, 0, 0, 0], limit: 1, enabled: true }]
    applyStep({ kind: 'exchange', recipeId: 'r', in: [1, 0, 0, 0, 0], out: [0, 1, 0, 0, 0], after: [] })
    expect(state.recipes[0]).toMatchObject({ limit: 0, enabled: false })
    checkpoint('clear')
    state.inventory = [0, 0, 0, 0, 0]
    resetState()

    undo()
    expect(state.inventory).toEqual([0, 0, 0, 0, 0])
    undo()
    expect(state.inventory).toEqual([1, 1, 0, 0, 0])
    undo()
    expect(state.inventory).toEqual([2, 0, 0, 0, 0])
    expect(state.recipes[0]).toMatchObject({ limit: 1, enabled: true })
  })
})
