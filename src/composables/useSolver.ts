import { ref, shallowRef, watch } from 'vue'
import { solverInput, state } from '../store'
import type { SolverResult } from '../domain/types'
import SolverWorker from '../workers/solver.worker?worker'

const result = shallowRef<SolverResult | null>(null)
const running = ref(false)
const error = ref<string | null>(null)

let worker: Worker | null = null
let seq = 0


export function runSolver() {
  // a newer request makes the running search obsolete: kill it instead of waiting
  if (running.value && worker) {
    worker.terminate()
    worker = null
  }
  if (!worker) {
    worker = new SolverWorker()
    worker.onmessage = (e: MessageEvent<{ id: number; result?: SolverResult; error?: string }>) => {
      if (e.data.id !== seq) return
      running.value = false
      error.value = e.data.error ?? null
      if (e.data.result) result.value = e.data.result
    }
  }
  running.value = true
  worker.postMessage({ id: ++seq, input: solverInput() })
}

let timer: ReturnType<typeof setTimeout> | undefined
let started = false

export function useSolver() {
  if (!started) {
    started = true
    watch(
      () => [state.inventory, state.capacity, state.maxExchanges, state.recipes, state.custom, state.items, state.priorityId],
      () => {
        if (!state.autoSolve) return
        clearTimeout(timer)
        timer = setTimeout(runSolver, 150)
      },
      { deep: true },
    )
    runSolver()
  }
  return { result, running, error, runSolver }
}
