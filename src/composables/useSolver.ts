import { computed, ref, shallowRef, watch } from 'vue'
import { solverInput, state } from '../store'
import type { SolverResult } from '../domain/types'
import SolverWorker from '../workers/solver.worker?worker'

const result = shallowRef<SolverResult | null>(null)
const running = ref(false)
const error = ref<string | null>(null)

/** Bumped on every change of the solver's input. */
let inputVersion = 0
/** Input version the shown result was computed for. */
const resultVersion = ref(-1)
const currentVersion = ref(0)
/** The shown result no longer matches the data (a recalculation is pending, running, or — in manual mode — needed). */
const stale = computed(() => !!result.value && resultVersion.value !== currentVersion.value)

let worker: Worker | null = null
let seq = 0
let seqVersion = 0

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
      if (e.data.result) {
        result.value = e.data.result
        resultVersion.value = seqVersion
      }
    }
  }
  running.value = true
  seqVersion = inputVersion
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
        currentVersion.value = ++inputVersion
        if (!state.autoSolve) return
        clearTimeout(timer)
        timer = setTimeout(runSolver, 150)
      },
      { deep: true },
    )
    // switching automatic recalculation back on brings an outdated plan up to date
    watch(
      () => state.autoSolve,
      (on) => {
        if (on && resultVersion.value !== currentVersion.value) runSolver()
      },
    )
    runSolver()
  }
  return { result, running, error, stale, runSolver }
}
