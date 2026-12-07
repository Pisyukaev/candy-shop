<script setup lang="ts">
import { computed } from 'vue'
import CandyRow from './CandyRow.vue'
import { covers, total } from '../domain/candies'
import type { Recipe } from '../domain/types'
import { applyStep, state } from '../store'
import { editing } from '../ui'
import { t } from '../i18n'

const props = defineProps<{ recipe: Recipe; index: number; usedInPlan: number }>()
const emit = defineEmits<{ remove: [] }>()

const affordable = computed(() => {
  const r = props.recipe
  return (
    total(r.in) > 0 &&
    covers(state.inventory, r.in) &&
    total(state.inventory) - total(r.in) + total(r.out) <= state.capacity
  )
})

function apply() {
  if (!affordable.value) return
  applyStep({ kind: 'exchange', recipeId: props.recipe.id, in: props.recipe.in.slice(), out: props.recipe.out.slice(), after: [] })
}
</script>

<template>
  <div class="recipe" :class="{ 'recipe--lit': affordable, 'recipe--editing': editing }">
    <div v-if="editing" class="recipe__edit">
      <span class="recipe__num">{{ t().recipeN(index + 1) }}</span>
      <button class="btn-link btn-link--danger" @click="emit('remove')">{{ t().delete }}</button>
    </div>
    <CandyRow v-model="recipe.in" class="recipe__side recipe__side--in" :have="state.inventory" :editable="editing" :empty="t().empty" />
    <button
      class="arrow-btn"
      :class="{ 'arrow-btn--lit': affordable }"
      :disabled="!affordable"
      :title="affordable ? t().doExchangeLong : t().notEnough"
      @click="apply"
    >
      <span />
    </button>
    <CandyRow v-model="recipe.out" class="recipe__side" :editable="editing" :empty="t().empty" />
    <span v-if="usedInPlan && !editing" class="recipe__plan" :title="t().usedInPlan(usedInPlan)">×{{ usedInPlan }}</span>
  </div>
</template>
