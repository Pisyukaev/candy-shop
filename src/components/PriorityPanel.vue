<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CandyRow from './CandyRow.vue'
import StepList from './StepList.vue'
import RecalcNote from './RecalcNote.vue'
import { covers, deficit, total } from '../domain/candies'
import type { PlanStep } from '../domain/types'
import { applyStep, priorityItem, state } from '../store'
import { useSolver } from '../composables/useSolver'
import { itemLabel, t } from '../i18n'

const { result, running, stale } = useSolver()

const item = computed(() => priorityItem())
const name = computed(() => (item.value ? itemLabel(item.value.name, state.items.indexOf(item.value)) : ''))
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

function done(step: PlanStep) {
  applyStep(step)
}

function buyNow() {
  if (!item.value) return
  if (!confirm(t().confirmBought(name.value))) return
  applyStep({ kind: 'buy', itemId: item.value.id, cost: item.value.cost.slice(), after: [] })
}
</script>

<template>
  <section v-if="item" id="priority" class="plan goal stale-able" :class="{ stale: stale && !readyNow }">
    <i class="rivet rivet--tl" /><i class="rivet rivet--tr" /><i class="rivet rivet--bl" /><i class="rivet rivet--br" />
    <h2 class="wood-title">★ {{ name }}</h2>
    <RecalcNote v-if="!readyNow" />

    <template v-if="readyNow">
      <p class="goal__verdict status--can">{{ t().readyNow }}</p>
      <p class="goal__line"><button class="btn-mini" @click="buyNow">{{ t().boughtInGame }}</button></p>
    </template>

    <template v-else-if="g">
      <p v-if="g.reachable" class="goal__verdict status--can">
        {{ t().canCollect }} <b>{{ t().exchanges(g.exchanges) }}</b>
      </p>
      <template v-else>
        <p class="goal__verdict status--no">{{ t().cannotCollect }}</p>
        <p class="goal__line">{{ t().missingNow }} <CandyRow :model-value="missingNow" :size="26" /></p>
        <template v-if="g.path.length">
          <p v-if="g.options.length > 1" class="goal__line">{{ t().pickOption }}</p>
          <div v-if="g.options.length > 1" class="goal__options">
            <button
              v-for="(o, i) in g.options"
              :key="i"
              class="goal-option"
              :class="{ 'goal-option--on': i === sel }"
              @click="sel = i"
            >
              <b>{{ o.exchanges ? t().exchanges(o.exchanges) : t().noExchanges }}</b>
              <span>{{ t().willMiss(t().candiesShort(total(o.missing))) }}</span>
            </button>
          </div>
          <p class="goal__line">
            {{ opt!.exchanges ? t().afterExchanges(opt!.exchanges) : t().missingNoExchanges }}
            <CandyRow :model-value="opt!.missing" :size="26" />
          </p>
        </template>
        <p v-else class="goal__line">{{ t().noProgress }}</p>
      </template>

      <StepList :steps="opt!.path" @done="done" />

      <p v-if="opt!.path.length" class="plan__left">
        {{ g.reachable ? t().afterBuy : t().afterExchangesHave }}
        <CandyRow :model-value="g.reachable ? leftoverAfter : finalCandies" :size="24" :empty="t().nothing" />
      </p>
      <p v-if="!g.complete" class="hint status--reach">{{ t().limitHit }}</p>
    </template>

    <p v-else class="hint">{{ running ? t().calculating : t().pressCalculate }}</p>
  </section>
</template>
