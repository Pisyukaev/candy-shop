<script setup lang="ts">
import CandyRow from './CandyRow.vue'
import type { PlanStep } from '../domain/types'
import { state } from '../store'

defineProps<{ steps: PlanStep[] }>()
const emit = defineEmits<{ done: [PlanStep] }>()

const itemName = (id: string) => state.items.find((i) => i.id === id)?.name ?? 'Предмет'
const recipeName = (id: string) => {
  if (id === 'custom') return 'Свой рецепт'
  const i = state.recipes.findIndex((r) => r.id === id)
  return i >= 0 ? `Рецепт ${i + 1}` : 'Рецепт'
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
        <span class="step__label step__label--buy">Обменять</span>
        <b class="step__item">{{ itemName(s.itemId) }}</b>
        <CandyRow :model-value="s.cost" :size="24" />
      </template>
      <span class="step__after" title="Конфеты после шага"><CandyRow :model-value="s.after" :size="16" empty="0" /></span>
      <button v-if="i === 0" class="btn-mini" title="Я сделал этот шаг в игре — обновить конфеты" @click="emit('done', s)">
        ✔ сделал
      </button>
    </li>
  </ol>
</template>
