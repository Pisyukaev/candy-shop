<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CandyRow from './CandyRow.vue'
import StepList from './StepList.vue'
import { covers, deficit, total } from '../domain/candies'
import { afterExchangesText, exchangesText, plural } from '../domain/format'
import type { PlanStep } from '../domain/types'
import { applyStep, priorityItem, state } from '../store'
import { useSolver } from '../composables/useSolver'

const { result, running } = useSolver()

const item = computed(() => priorityItem())
const cost = computed(() => item.value?.cost ?? [])
const readyNow = computed(() => !!item.value && covers(state.inventory, cost.value))
const missingNow = computed(() => deficit(state.inventory, cost.value))
const g = computed(() => (item.value ? result.value?.goal : undefined))
/** Selected trade-off when the item can't be fully collected. */
const sel = ref(0)
watch(g, () => (sel.value = 0))
const opt = computed(() => (g.value && !g.value.reachable ? (g.value.options[sel.value] ?? g.value) : g.value))
const finalCandies = computed(() => {
  const p = opt.value?.path ?? []
  return p.length ? p[p.length - 1].after : state.inventory
})
const leftoverAfter = computed(() => finalCandies.value.map((n, t) => Math.max(0, n - cost.value[t])))
const candiesText = (n: number) => `${n} ${plural(n, 'конфеты', 'конфет', 'конфет')}`

function done(step: PlanStep) {
  applyStep(step)
}

function buyNow() {
  if (!item.value) return
  if (!confirm(`Отметить «${item.value.name}» как полученный? Конфеты будут списаны, слот очистится.`)) return
  applyStep({ kind: 'buy', itemId: item.value.id, cost: item.value.cost.slice(), after: [] })
}
</script>

<template>
  <section v-if="item" id="priority" class="plan goal">
    <i class="rivet rivet--tl" /><i class="rivet rivet--tr" /><i class="rivet rivet--bl" /><i class="rivet rivet--br" />
    <h2 class="wood-title">★ {{ item.name }}</h2>

    <template v-if="readyNow">
      <p class="goal__verdict status--can">✔ Конфет уже хватает — можно обменивать!</p>
      <p class="goal__line"><button class="btn-mini" @click="buyNow">✔ обменял в игре</button></p>
    </template>

    <template v-else-if="g">
      <p v-if="g.reachable" class="goal__verdict status--can">
        ✔ Можно собрать за <b>{{ exchangesText(g.exchanges) }}</b>
      </p>
      <template v-else>
        <p class="goal__verdict status--no">✘ Полностью собрать сейчас нельзя</p>
        <p class="goal__line">Сейчас не хватает: <CandyRow :model-value="missingNow" :size="26" /></p>
        <template v-if="g.path.length">
          <p v-if="g.options.length > 1" class="goal__line">Выберите вариант — меньше обменов или ближе к цели:</p>
          <div v-if="g.options.length > 1" class="goal__options">
            <button
              v-for="(o, i) in g.options"
              :key="i"
              class="goal-option"
              :class="{ 'goal-option--on': i === sel }"
              @click="sel = i"
            >
              <b>{{ o.exchanges ? exchangesText(o.exchanges) : 'без обменов' }}</b>
              <span>не хватит {{ candiesText(total(o.missing)) }}</span>
            </button>
          </div>
          <p class="goal__line">
            {{ opt!.exchanges ? `После ${afterExchangesText(opt!.exchanges)} не хватит только:` : 'Без обменов не хватает:' }}
            <CandyRow :model-value="opt!.missing" :size="26" />
          </p>
        </template>
        <p v-else class="goal__line">Обмены не приближают к цели — нужно добыть ещё конфет в играх.</p>
      </template>

      <StepList :steps="opt!.path" @done="done" />

      <p v-if="opt!.path.length" class="plan__left">
        {{ g.reachable ? 'После обмена на предмет останется:' : 'После этих обменов у вас будет:' }}
        <CandyRow :model-value="g.reachable ? leftoverAfter : finalCandies" :size="24" empty="ничего" />
      </p>
      <p v-if="!g.complete" class="hint status--reach">Поиск упёрся в лимит — увеличьте «Макс. обменов» в настройках.</p>
    </template>

    <p v-else class="hint">{{ running ? 'Считаю…' : 'Нажмите «Рассчитать».' }}</p>
  </section>
</template>
