<script setup lang="ts">
import { computed } from 'vue'
import CandyIcon from './CandyIcon.vue'
import { CANDY_TYPES } from '../domain/candies'
import { candyName, t } from '../i18n'
import type { CandyVector } from '../domain/types'

const props = withDefaults(
  defineProps<{
    modelValue: CandyVector
    /** When given, candies the player doesn't have are dimmed (like in the game). */
    have?: CandyVector
    editable?: boolean
    size?: number
    empty?: string
  }>(),
  { editable: false, size: 32, empty: '' },
)
const emit = defineEmits<{ 'update:modelValue': [CandyVector] }>()

const units = computed(() => {
  const out: { t: number; dim: boolean; key: string }[] = []
  props.modelValue.forEach((n, t) => {
    for (let i = 0; i < n; i++) out.push({ t, dim: props.have ? i >= props.have[t] : false, key: `${t}-${i}` })
  })
  return out
})

function change(t: number, d: number) {
  const v = props.modelValue.slice()
  v[t] = Math.max(0, v[t] + d)
  emit('update:modelValue', v)
}
</script>

<template>
  <div class="candy-row" :class="{ 'candy-row--edit': editable }">
    <span class="candy-row__icons">
      <template v-for="u in units" :key="u.key">
        <button
          v-if="editable"
          class="candy-row__remove"
          :title="t().remove(candyName(CANDY_TYPES[u.t].id))"
          @click="change(u.t, -1)"
        >
          <CandyIcon :type="u.t" :size="size" :dim="u.dim" />
        </button>
        <CandyIcon v-else :type="u.t" :size="size" :dim="u.dim" />
      </template>
      <span v-if="!units.length && empty" class="candy-row__empty">{{ empty }}</span>
    </span>
    <span v-if="editable" class="palette">
      <button
        v-for="(c, k) in CANDY_TYPES"
        :key="c.id"
        class="palette__btn"
        :title="t().add(candyName(c.id))"
        @click="change(k, 1)"
      >
        <CandyIcon :type="k" :size="18" />
      </button>
    </span>
  </div>
</template>
