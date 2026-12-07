<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import CandySelect from './CandySelect.vue'
import { K, total } from '../domain/candies'
import { applyStep, state } from '../store'
import { CUSTOM_IN, CUSTOM_OUT } from '../domain/defaults'
import { t } from '../i18n'

const from = ref(0)
const to = ref(1)
watch(from, (f) => {
  if (to.value === f) to.value = (f + 1) % K
})

const affordable = computed(
  () =>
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
  <div class="custom">
    <CandySelect v-model="from" :label="t().give" :count="CUSTOM_IN" dim-by-inventory />
    <button
      class="arrow-btn arrow-btn--box"
      :class="{ 'arrow-btn--lit': affordable }"
      :disabled="!affordable"
      :title="t().doExchange"
      @click="apply"
    >
      <span />
    </button>
    <CandySelect v-model="to" :label="t().get" :count="CUSTOM_OUT" :disabled-value="from" />
  </div>
  <p class="hint">{{ t().customHint }}</p>
</template>
