<script setup lang="ts">
import { computed } from 'vue'
import CandyStepper from './CandyStepper.vue'
import CandyRow from './CandyRow.vue'
import { CANDY_TYPES, covers, deficit, total, zeros } from '../domain/candies'
import { exchangesText } from '../domain/format'
import type { ItemReachability, WantedItem } from '../domain/types'
import { state } from '../store'
import { focusedItemId } from '../ui'

const props = defineProps<{ item: WantedItem; index: number; reach?: ItemReachability; complete: boolean; inPlan: boolean }>()

const isPriority = computed(() => state.priorityId === props.item.id)
const hasCost = computed(() => total(props.item.cost) > 0)
const missing = computed(() => deficit(state.inventory, props.item.cost))

const status = computed(() => {
  if (!hasCost.value) return { cls: 'off', text: 'Укажите цену в конфетах' }
  if (covers(state.inventory, props.item.cost)) return { cls: 'can', text: 'Хватает уже сейчас' }
  if (props.reach?.reachable) return { cls: 'reach', text: `Достижимо за ${exchangesText(props.reach.exchanges ?? 0)}` }
  return { cls: 'no', text: props.complete ? 'Недостижимо обменами' : 'Не найдено в пределах лимита' }
})

function setCount(t: number, n: number) {
  const v = props.item.cost.slice()
  v[t] = n
  props.item.cost = v
}

function togglePriority() {
  state.priorityId = isPriority.value ? null : props.item.id
  if (state.priorityId) document.getElementById('priority')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

function showPath() {
  focusedItemId.value = props.item.id
  document.getElementById('plan')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <article class="slot-card" :class="[`slot-card--${status.cls}`, { 'slot-card--prio': isPriority }]">
    <span v-if="isPriority" class="slot-card__ribbon">★ Приоритет</span>
    <header class="slot-card__head">
      <input v-model="item.name" class="slot-card__name" :placeholder="`Предмет ${index + 1}`" maxlength="60" />
      <button
        type="button"
        class="prio-btn"
        :class="{ 'prio-btn--on': isPriority }"
        :disabled="!hasCost && !isPriority"
        :aria-pressed="isPriority"
        :aria-label="isPriority ? 'Снять приоритет' : 'Сделать приоритетом'"
        :title="
          isPriority
            ? 'Снять приоритет'
            : hasCost
              ? 'Сделать приоритетом: обмены в первую очередь считаются для этого предмета'
              : 'Сначала укажите цену'
        "
        @click="togglePriority"
      >
        <svg class="prio-btn__star" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.86l-5.5 2.89 1.05-6.12L3.1 9.3l6.15-.9z"
            :fill="isPriority ? 'currentColor' : 'none'"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </header>

    <div class="slot-card__counters">
      <CandyStepper
        v-for="(c, t) in CANDY_TYPES"
        :key="c.id"
        :type="t"
        :model-value="item.cost[t]"
        :short="missing[t] > 0"
        :size="36"
        @update:model-value="setCount(t, $event)"
      />
    </div>

    <footer class="slot-card__foot">
      <span class="slot-card__status" :class="`status--${status.cls}`">
        {{ status.text }}
        <span v-if="inPlan" class="slot-card__inplan">в плане</span>
      </span>
      <span v-if="status.cls === 'no' && hasCost" class="slot-card__missing">
        не хватает <CandyRow :model-value="missing" :size="18" />
      </span>
      <span class="slot-card__actions">
        <button v-if="status.cls === 'reach' && !isPriority" class="btn-link" @click="showPath">путь</button>
        <button v-if="hasCost" class="btn-link btn-link--danger" @click="item.cost = zeros()">очистить</button>
      </span>
    </footer>
  </article>
</template>
