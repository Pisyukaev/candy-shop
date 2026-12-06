import { describe, expect, it } from 'vitest'
import { decodeState, encodeState, sharedData } from './share'
import { defaultState } from './domain/defaults'

describe('share link', () => {
  it('round-trips the state (ids are regenerated, priority kept by slot)', async () => {
    const s = defaultState()
    s.inventory = [5, 0, 2, 1, 7]
    s.recipes[1].limit = 2
    s.recipes[2].enabled = false
    s.items[1].name = 'Аркана'
    s.priorityId = s.items[1].id

    const data = await encodeState(s)
    expect(data).toMatch(/^[zj][A-Za-z0-9_-]+$/)
    const back = (await decodeState(data))!
    expect(back.inventory).toEqual(s.inventory)
    expect(back.recipes.map(({ id: _, ...r }) => r)).toEqual(s.recipes.map(({ id: _, ...r }) => r))
    expect(back.items.map((i) => [i.name, i.cost])).toEqual(s.items.map((i) => [i.name, i.cost]))
    expect(back.priorityId).toBe(back.items[1].id)
    expect(back.custom).toEqual(s.custom)
  })

  it('no priority stays none', async () => {
    const back = (await decodeState(await encodeState(defaultState())))!
    expect(back.priorityId).toBeNull()
  })

  it('rejects broken data', async () => {
    expect(await decodeState('zAAAA')).toBeNull()
    expect(await decodeState('x' + btoa('{}'))).toBeNull()
    expect(await decodeState('j' + btoa('{"version":2}'))).toBeNull()
  })

  it('reads data only from #s=', () => {
    expect(sharedData('#s=zABC')).toBe('zABC')
    expect(sharedData('#other')).toBeNull()
    expect(sharedData('')).toBeNull()
  })
})
