<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { lastUndo, undo, undoSeq } from '../store'
import { t } from '../i18n'

/** Text of the visible toast; `withButton` = it offers to undo. */
const shown = ref<{ text: string; withButton: boolean } | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

function show(text: string, withButton: boolean, ms: number) {
  shown.value = { text, withButton }
  clearTimeout(timer)
  timer = setTimeout(() => (shown.value = null), ms)
}

watch(undoSeq, () => {
  if (lastUndo.value) show(t().undoWhat[lastUndo.value], true, 7000)
})

function doUndo() {
  if (undo()) show(t().undone, false, 1800)
}

// Ctrl+Z / Cmd+Z outside text fields (there the browser's own undo works)
function onKeydown(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.code !== 'KeyZ') return
  const el = e.target
  if (el instanceof Element && el.closest('input, textarea, select, [contenteditable]')) return
  e.preventDefault()
  doUndo()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  clearTimeout(timer)
})
</script>

<template>
  <Transition name="toast">
    <div v-if="shown" class="toast toast--undo" role="status">
      <span>{{ shown.text }}</span>
      <button v-if="shown.withButton" class="toast__btn" :title="t().undoBtnTitle" @click="doUndo">↶ {{ t().undoBtn }}</button>
    </div>
  </Transition>
</template>
