import { solve } from '../domain/solver'
import type { SolverInput } from '../domain/types'

self.onmessage = (e: MessageEvent<{ id: number; input: SolverInput }>) => {
  const { id, input } = e.data
  try {
    const result = solve({ ...input, goal: undefined })
    if (input.goal?.some((n) => n > 0)) {
      // the goal is searched without shop items: their purchase flags would only multiply the state space
      const g = solve({ ...input, items: [] })
      result.goal = g.goal
      result.states += g.states
      result.ms += g.ms
    }
    self.postMessage({ id, result })
  } catch (err) {
    self.postMessage({ id, error: String(err) })
  }
}
