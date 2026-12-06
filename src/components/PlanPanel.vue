<script setup lang="ts">
import { computed } from 'vue'
import CandyRow from './CandyRow.vue'
import StepList from './StepList.vue'
import RecalcNote from './RecalcNote.vue'
import type { PlanStep } from '../domain/types'
import { applyStep, priorityItem, state } from '../store'
import { focusedItemId } from '../ui'
import { itemLabel, locale, t } from '../i18n'
import { useSolver } from '../composables/useSolver'

const { result, running, error, stale } = useSolver()

const itemName = (id: string) => {
  const i = state.items.findIndex((it) => it.id === id)
  return i >= 0 ? itemLabel(state.items[i].name, i) : t().item
}

const focused = computed(() => {
  const id = focusedItemId.value
  const r = result.value?.items[id ?? '']
  return id && r?.reachable ? { id, path: r.path ?? [], exchanges: r.exchanges ?? 0 } : null
})

const steps = computed<PlanStep[]>(() => focused.value?.path ?? result.value?.plan ?? [])
const leftover = computed(() => {
  const s = steps.value
  return s.length ? s[s.length - 1].after : state.inventory
})
const bought = computed(() => result.value?.boughtItemIds ?? [])
const prio = computed(() => priorityItem())
const prioName = computed(() => (prio.value ? itemName(prio.value.id) : ''))
const prioMissing = computed(() => !!prio.value && !bought.value.includes(prio.value.id))

function done(step: PlanStep) {
  applyStep(step)
  if (step.kind === 'buy' && step.itemId === focusedItemId.value) focusedItemId.value = null
}
</script>

<template>
  <section id="plan" class="plan stale-able" :class="{ stale }">
    <i class="rivet rivet--tl" /><i class="rivet rivet--tr" /><i class="rivet rivet--bl" /><i class="rivet rivet--br" />
    <h2 class="wood-title">{{ focused ? t().pathTo(itemName(focused.id)) : t().whatCanGet }}</h2>
    <RecalcNote />

    <p v-if="error" class="status--no">{{ t().calcError }} {{ error }}</p>
    <p v-else-if="!result" class="hint">{{ running ? t().calculating : t().pressCalculate }}</p>

    <template v-else>
      <p v-if="focused" class="plan__summary">
        {{ t().shortestPath }} <b>{{ t().exchanges(focused.exchanges) }}</b>
        <button class="btn-link" @click="focusedItemId = null">{{ t().backToBest }}</button>
      </p>
      <p v-else-if="!bought.length" class="plan__summary">
        {{ t().noneBefore }} <b>{{ t().noneBold }}</b>{{ result.complete ? '' : t().noneLimit }}.
        <template v-if="prio">{{ t().noneHowClose(prioName) }}</template>
      </p>
      <p v-else class="plan__summary">
        {{ t().canGet }} <b>{{ t().items(bought.length) }}</b> {{ t().forWord }} <b>{{ t().exchanges(result.exchanges) }}</b>:
        {{ bought.map(itemName).join(', ') }}
        <span v-if="prio && !prioMissing" class="plan__note">{{ t().prioCounted(prioName) }}</span>
        <span v-else-if="prioMissing" class="plan__note status--reach">{{ t().prioNotIn(prioName) }}</span>
      </p>

      <StepList :steps="steps" @done="done" />

      <p v-if="steps.length" class="plan__left">{{ t().leftover }} <CandyRow :model-value="leftover" :size="24" :empty="t().nothing" /></p>
      <p class="hint">
        {{ t().statesChecked(result.states.toLocaleString(locale), result.ms) }}
        <span v-if="!result.complete" class="status--reach">{{ t().limitHit }}</span>
      </p>
    </template>
  </section>
</template>
