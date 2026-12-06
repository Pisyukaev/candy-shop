<script setup lang="ts">
import { computed } from 'vue'
import CandyIcon from './CandyIcon.vue'
import { CANDY_TYPES } from '../domain/candies'
import { candyName, t } from '../i18n'

/** Candy counter: big ▲/▼ buttons around the candy, count shown on the icon like a stack in the game inventory. */
const props = withDefaults(
  defineProps<{
    modelValue: number
    type: number
    /** Highlight as "not enough of this candy". */
    short?: boolean
    size?: number
    max?: number
  }>(),
  { short: false, size: 40, max: 99 },
)
const emit = defineEmits<{ 'update:modelValue': [number] }>()

const name = computed(() => candyName(CANDY_TYPES[props.type].id))
const set = (v: number) => emit('update:modelValue', Math.max(0, Math.min(props.max, v)))
</script>

<template>
  <div class="stepper" :class="{ 'stepper--zero': !modelValue, 'stepper--short': short }" :title="`${name}: ${modelValue}`">
    <button
      type="button"
      class="stepper__btn stepper__btn--up"
      :disabled="modelValue >= max"
      :aria-label="t().add(name)"
      @click="set(modelValue + 1)"
    >
      <span />
    </button>
    <div class="stepper__face">
      <span class="stepper__stack">
        <CandyIcon :type="type" :size="size" :dim="!modelValue" />
        <b class="stepper__count">{{ modelValue }}</b>
      </span>
    </div>
    <button
      type="button"
      class="stepper__btn stepper__btn--down"
      :disabled="!modelValue"
      :aria-label="t().remove(name)"
      @click="set(modelValue - 1)"
    >
      <span />
    </button>
  </div>
</template>
