<script setup lang="ts">
import CandyRow from './CandyRow.vue'
import type { PlanStep } from '../domain/types'
import { state } from '../store'
import { itemLabel, t } from '../i18n'

defineProps<{ steps: PlanStep[] }>()
const emit = defineEmits<{ done: [PlanStep] }>()

const itemName = (id: string) => {
  const i = state.items.findIndex((it) => it.id === id)
  return i >= 0 ? itemLabel(state.items[i].name, i) : t().item
}
const recipeName = (id: string) => {
  if (id === 'custom') return t().customRecipe
  const i = state.recipes.findIndex((r) => r.id === id)
  return i >= 0 ? t().recipeN(i + 1) : t().recipe
}
</script>

<template>
  <ol v-if="steps.length" class="steps">
    <li v-for="(s, i) in steps" :key="i" class="step" :class="{ 'step--buy': s.kind === 'buy' }">
      <span class="step__n">{{ i + 1 }}</span>
      <template v-if="s.kind === 'exchange'">
        <span class="step__label">{{ recipeName(s.recipeId) }}</span>
        <CandyRow :model-value="s.in" :size="28" />
        <span class="step__arrow">▶</span>
        <CandyRow :model-value="s.out" :size="28" />
      </template>
      <template v-else>
        <span class="step__label step__label--buy">{{ t().exchangeItem }}</span>
        <b class="step__item">{{ itemName(s.itemId) }}</b>
        <CandyRow :model-value="s.cost" :size="24" />
      </template>
      <span class="step__after" :title="t().afterStep"><CandyRow :model-value="s.after" :size="16" empty="0" /></span>
      <button v-if="i === 0" class="btn-mini" :title="t().didStepTitle" @click="emit('done', s)">
        {{ t().didStep }}
      </button>
    </li>
  </ol>
</template>
