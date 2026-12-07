<script setup lang="ts">
import { ref, watch } from 'vue'
import { t } from '../i18n'

/** Number setting in the game style: caption on top, navy box with ‹ value › buttons. */
const props = defineProps<{ modelValue: number; label: string; min: number; max: number; title?: string }>()
const emit = defineEmits<{ 'update:modelValue': [number] }>()

const clamp = (v: number) => Math.max(props.min, Math.min(props.max, Math.round(v)))
const set = (v: number) => emit('update:modelValue', clamp(v))

// the text is edited freely and applied on blur / Enter, so a half-typed number isn't clamped mid-way
const text = ref(String(props.modelValue))
watch(
  () => props.modelValue,
  (v) => (text.value = String(v)),
)
function commit() {
  const v = Number(text.value)
  if (text.value.trim() === '' || !Number.isFinite(v)) text.value = String(props.modelValue)
  else {
    set(v)
    text.value = String(clamp(v))
  }
}
</script>

<template>
  <label class="num-field" :title="title">
    <span class="num-field__label">{{ label }}</span>
    <span class="num-field__box">
      <button
        type="button"
        class="num-field__btn num-field__btn--down"
        :disabled="modelValue <= min"
        :aria-label="t().decrease(label)"
        @click="set(modelValue - 1)"
      >
        <span />
      </button>
      <input
        v-model="text"
        class="num-field__input"
        type="text"
        inputmode="numeric"
        @blur="commit"
        @keydown.enter="commit"
        @keydown.up.prevent="set(modelValue + 1)"
        @keydown.down.prevent="set(modelValue - 1)"
      />
      <button
        type="button"
        class="num-field__btn num-field__btn--up"
        :disabled="modelValue >= max"
        :aria-label="t().increase(label)"
        @click="set(modelValue + 1)"
      >
        <span />
      </button>
    </span>
  </label>
</template>
