<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import CandyIcon from './CandyIcon.vue'
import { CANDY_TYPES, K } from '../domain/candies'
import { state } from '../store'
import { candyName } from '../i18n'

/** Game-styled candy dropdown: shows `count` icons of the chosen candy, opens a list with candy pictures. */
const props = withDefaults(
  defineProps<{
    modelValue: number
    label: string
    count?: number
    /** Dim icons beyond what the player owns (for the "give" side). */
    dimByInventory?: boolean
    /** Option hidden from the list (e.g. the candy chosen on the other side). */
    disabledValue?: number
  }>(),
  { count: 1, dimByInventory: false, disabledValue: -1 },
)
const emit = defineEmits<{ 'update:modelValue': [number] }>()

const open = ref(false)
const up = ref(false)
const active = ref(props.modelValue)
const root = ref<HTMLElement | null>(null)
const listId = useId()

const isDisabled = (t: number) => t === props.disabledValue

function show() {
  active.value = props.modelValue
  // open upwards when there isn't room below (the cauldron panel is sticky near the screen bottom)
  const r = root.value?.getBoundingClientRect()
  up.value = !!r && innerHeight - r.bottom < 240 && r.top > 240
  open.value = true
}

function pick(t: number) {
  if (isDisabled(t)) return
  emit('update:modelValue', t)
  open.value = false
  root.value?.querySelector<HTMLButtonElement>('.select-box')?.focus()
}

function move(d: number) {
  let t = active.value
  for (let i = 0; i < K; i++) {
    t = (t + d + K) % K
    if (!isDisabled(t)) break
  }
  active.value = t
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) return show()
    move(e.key === 'ArrowDown' ? 1 : -1)
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    if (open.value) pick(active.value)
    else show()
  } else if (e.key === 'Escape' || e.key === 'Tab') {
    open.value = false
  }
}

function onOutside(e: PointerEvent) {
  if (open.value && root.value && !root.value.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('pointerdown', onOutside))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside))
</script>

<template>
  <div ref="root" class="candy-select" :class="{ 'candy-select--open': open, 'candy-select--up': up }">
    <button
      type="button"
      class="select-box"
      :aria-label="`${label}: ${candyName(CANDY_TYPES[modelValue].id)}`"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listId"
      @click="open ? (open = false) : show()"
      @keydown="onKey"
    >
      <span class="select-box__icons">
        <CandyIcon
          v-for="n in count"
          :key="n"
          :type="modelValue"
          :size="32"
          :dim="dimByInventory && n > state.inventory[modelValue]"
        />
      </span>
    </button>

    <ul v-show="open" :id="listId" class="candy-select__menu" role="listbox" :aria-label="label">
      <template v-for="(c, t) in CANDY_TYPES" :key="c.id">
      <li
        v-if="!isDisabled(t)"
        role="option"
        :title="candyName(c.id)"
        :aria-label="candyName(c.id)"
        class="candy-select__option"
        :class="{
          'candy-select__option--active': t === active,
          'candy-select__option--selected': t === modelValue,
        }"
        :aria-selected="t === modelValue"
        @mouseenter="active = t"
        @click="pick(t)"
      >
        <span class="select-box__icons">
          <CandyIcon
            v-for="n in count"
            :key="n"
            :type="t"
            :size="32"
            :dim="dimByInventory && n > state.inventory[t]"
          />
        </span>
      </li>
      </template>
    </ul>
  </div>
</template>
