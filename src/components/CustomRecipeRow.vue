<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CandySelect from './CandySelect.vue'
import { K, total } from '../domain/candies'
import { applyStep, state } from '../store'
import { CUSTOM_IN, CUSTOM_OUT } from '../domain/defaults'
import { editing } from '../ui'

const from = ref(0)
const to = ref(1)
watch(from, (f) => {
  if (to.value === f) to.value = (f + 1) % K
})

const affordable = computed(
  () =>
    state.custom.enabled &&
    from.value !== to.value &&
    state.inventory[from.value] >= CUSTOM_IN &&
    total(state.inventory) - CUSTOM_IN + CUSTOM_OUT <= state.capacity,
)

function apply() {
  if (!affordable.value) return
  const i = Array(K).fill(0)
  const o = Array(K).fill(0)
  i[from.value] = CUSTOM_IN
  o[to.value] = CUSTOM_OUT
  applyStep({ kind: 'exchange', recipeId: 'custom', in: i, out: o, after: [] })
}
</script>

<template>
  <div class="custom" :class="{ 'custom--off': !state.custom.enabled }">
    <CandySelect v-model="from" label="Что отдать" :count="CUSTOM_IN" dim-by-inventory />
    <button
      class="arrow-btn arrow-btn--box"
      :class="{ 'arrow-btn--lit': affordable }"
      :disabled="!affordable"
      title="Сделать этот обмен"
      @click="apply"
    >
      <span />
    </button>
    <CandySelect v-model="to" label="Что получить" :count="CUSTOM_OUT" :disabled-value="from" />
  </div>
  <div v-if="editing" class="custom__edit">
    <label class="check"><input v-model="state.custom.enabled" type="checkbox" /> активен</label>
    <label title="0 = без ограничений">лимит <input v-model.number="state.custom.limit" class="field field--num" type="number" min="0" max="20" /></label>
  </div>
  <p class="hint">3 одинаковые конфеты → 1 любая другая. Калькулятор сам перебирает все варианты.</p>
</template>
