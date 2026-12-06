<script setup lang="ts">
import { computed } from 'vue'
import CandyRow from './CandyRow.vue'
import StepList from './StepList.vue'
import { exchangesText, itemsText } from '../domain/format'
import type { PlanStep } from '../domain/types'
import { applyStep, priorityItem, state } from '../store'
import { focusedItemId } from '../ui'
import { useSolver } from '../composables/useSolver'

const { result, running, error } = useSolver()

const itemName = (id: string) => state.items.find((i) => i.id === id)?.name ?? 'Предмет'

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
const prioMissing = computed(() => !!prio.value && !bought.value.includes(prio.value.id))

function done(step: PlanStep) {
  applyStep(step)
  if (step.kind === 'buy' && step.itemId === focusedItemId.value) focusedItemId.value = null
}
</script>

<template>
  <section id="plan" class="plan">
    <i class="rivet rivet--tl" /><i class="rivet rivet--tr" /><i class="rivet rivet--bl" /><i class="rivet rivet--br" />
    <h2 class="wood-title">{{ focused ? `Путь к «${itemName(focused.id)}»` : 'Что можно получить' }}</h2>

    <p v-if="error" class="status--no">Ошибка расчёта: {{ error }}</p>
    <p v-else-if="!result" class="hint">{{ running ? 'Считаю…' : 'Нажмите «Рассчитать».' }}</p>

    <template v-else>
      <p v-if="focused" class="plan__summary">
        Кратчайший путь: <b>{{ exchangesText(focused.exchanges) }}</b>
        <button class="btn-link" @click="focusedItemId = null">← к лучшему плану</button>
      </p>
      <p v-else-if="!bought.length" class="plan__summary">
        С текущими конфетами и рецептами <b>ни один из предметов получить нельзя</b>{{ result.complete ? '' : ' (в пределах лимита поиска)' }}.
        <template v-if="prio"> Как подобраться к «{{ prio.name }}» ближе всего — в блоке ★ выше.</template>
      </p>
      <p v-else class="plan__summary">
        Можно получить <b>{{ itemsText(bought.length) }}</b> за <b>{{ exchangesText(result.exchanges) }}</b>:
        {{ bought.map(itemName).join(', ') }}
        <span v-if="prio && !prioMissing" class="plan__note">★ приоритет «{{ prio.name }}» учтён в первую очередь</span>
        <span v-else-if="prioMissing" class="plan__note status--reach">★ «{{ prio!.name }}» сюда не входит — путь к нему выше</span>
      </p>

      <StepList :steps="steps" @done="done" />

      <p v-if="steps.length" class="plan__left">Останется: <CandyRow :model-value="leftover" :size="24" empty="ничего" /></p>
      <p class="hint">
        Проверено состояний: {{ result.states.toLocaleString('ru') }} за {{ result.ms }} мс.
        <span v-if="!result.complete" class="status--reach">Поиск упёрся в лимит — увеличьте «Макс. обменов» в настройках.</span>
      </p>
    </template>
  </section>
</template>
