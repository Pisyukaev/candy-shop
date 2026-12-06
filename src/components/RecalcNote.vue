<script setup lang="ts">
import { computed } from 'vue'
import { state } from '../store'
import { t } from '../i18n'
import { useSolver } from '../composables/useSolver'

const { running, stale } = useSolver()
/** Recalculation is on its way (vs. manual mode, where the player has to press "Calculate"). */
const busy = computed(() => running.value || state.autoSolve)
</script>

<template>
  <span v-if="stale" class="recalc" :class="{ 'recalc--busy': busy }" role="status">
    {{ busy ? t().recalculating : t().staleResult }}
  </span>
</template>
