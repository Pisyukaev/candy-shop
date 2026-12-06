<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import WantedSlot from './components/WantedSlot.vue'
import PriorityPanel from './components/PriorityPanel.vue'
import CauldronPanel from './components/CauldronPanel.vue'
import PlanPanel from './components/PlanPanel.vue'
import ScreenshotImport from './components/ScreenshotImport.vue'
import { imageFrom, readScreenshot } from './composables/useScreenshotImport'
import logo from './assets/ui/logo.webp'
import { hadSavedState, parseState, replaceState, resetState, state } from './store'
import { clearSharedHash, decodeState, sharedData, shareUrl } from './share'
import { editing } from './ui'
import { useSolver } from './composables/useSolver'

const { result } = useSolver()
const planIds = computed(() => new Set(result.value?.boughtItemIds ?? []))
const fileInput = ref<HTMLInputElement | null>(null)
const shotInput = ref<HTMLInputElement | null>(null)

function pickScreenshot(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) readScreenshot(file)
  ;(e.target as HTMLInputElement).value = ''
}

// Ctrl+V anywhere on the page (except in text fields) and drag & drop of a picture
function onPaste(e: ClipboardEvent) {
  const t = e.target
  if (t instanceof Element && t.closest('input, textarea, [contenteditable]')) return
  const file = imageFrom(e.clipboardData)
  if (!file) return
  e.preventDefault()
  readScreenshot(file)
}
const dragging = ref(false)
let dragDepth = 0
const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files')
function onDragEnter(e: DragEvent) {
  if (!hasFiles(e)) return
  dragDepth++
  dragging.value = true
}
function onDragLeave(e: DragEvent) {
  if (!hasFiles(e)) return
  dragDepth = Math.max(0, dragDepth - 1)
  if (!dragDepth) dragging.value = false
}
function onDragOver(e: DragEvent) {
  if (hasFiles(e)) e.preventDefault()
}
function onDrop(e: DragEvent) {
  dragDepth = 0
  dragging.value = false
  const file = imageFrom(e.dataTransfer)
  if (!file) return
  e.preventDefault()
  readScreenshot(file)
}
// ---------- share link ----------
const shareNote = ref('')
let shareNoteTimer: ReturnType<typeof setTimeout> | undefined
function note(text: string) {
  shareNote.value = text
  clearTimeout(shareNoteTimer)
  shareNoteTimer = setTimeout(() => (shareNote.value = ''), 2500)
}

async function share() {
  const url = await shareUrl(state)
  // phones: the system share sheet; desktop: copy to clipboard
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title: document.title, url })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  try {
    await navigator.clipboard.writeText(url)
    note('Ссылка скопирована')
  } catch {
    prompt('Скопируйте ссылку:', url)
  }
}

let askBeforeLoading = hadSavedState
async function loadShared() {
  const data = sharedData()
  if (!data) return
  clearSharedHash()
  const parsed = await decodeState(data)
  if (!parsed) {
    alert('Ссылка повреждена — не удалось прочитать данные калькулятора.')
    return
  }
  if (askBeforeLoading && !confirm('Открыть данные из ссылки? Ваши текущие конфеты, рецепты и предметы будут заменены.')) return
  askBeforeLoading = true
  replaceState(parsed)
  note('Данные из ссылки загружены')
}

onMounted(() => {
  loadShared()
  window.addEventListener('hashchange', loadShared)
  window.addEventListener('paste', onPaste)
  window.addEventListener('dragenter', onDragEnter)
  window.addEventListener('dragleave', onDragLeave)
  window.addEventListener('dragover', onDragOver)
  window.addEventListener('drop', onDrop)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', loadShared)
  window.removeEventListener('paste', onPaste)
  window.removeEventListener('dragenter', onDragEnter)
  window.removeEventListener('dragleave', onDragLeave)
  window.removeEventListener('dragover', onDragOver)
  window.removeEventListener('drop', onDrop)
})

function exportState() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'candy-shop.json'
  a.click()
  URL.revokeObjectURL(a.href)
}

async function importState(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  try {
    const parsed = parseState(JSON.parse(await file.text()))
    if (!parsed) throw new Error('bad format')
    replaceState(parsed)
  } catch {
    alert('Не удалось прочитать файл — это не сохранение калькулятора.')
  } finally {
    ;(e.target as HTMLInputElement).value = ''
  }
}

function reset() {
  if (confirm('Вернуть конфеты, рецепты и предметы к значениям по умолчанию?')) resetState()
}
</script>

<template>
  <div class="page">
    <header class="top">
      <img class="top__logo" :src="logo" alt="Dark Carnival" />
      <div class="top__titles">
        <h1 class="title">Карнавальная лавка конфет</h1>
        <p class="subtitle">Укажите цены до трёх предметов и свои конфеты — калькулятор найдёт самый выгодный обмен.</p>
      </div>
      <nav class="toolbar">
        <button class="tool-btn" :class="{ 'tool-btn--on': editing }" title="Изменить рецепты недели и настройки" @click="editing = !editing">
          {{ editing ? '✔ Готово' : '✎ Рецепты' }}
        </button>
        <button class="tool-btn" title="Распознать скриншот лавки из игры (можно просто нажать Ctrl+V или перетащить картинку)" @click="shotInput?.click()">
          Скриншот
        </button>
        <button class="tool-btn" title="Скопировать ссылку на страницу с вашими конфетами, рецептами и предметами" @click="share">
          Поделиться
        </button>
        <button class="tool-btn" title="Сохранить в файл" @click="exportState">Экспорт</button>
        <button class="tool-btn" title="Загрузить из файла" @click="fileInput?.click()">Импорт</button>
        <button class="tool-btn" title="Сбросить к значениям по умолчанию" @click="reset">Сброс</button>
        <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="importState" />
        <input ref="shotInput" type="file" accept="image/*" hidden @change="pickScreenshot" />
      </nav>
    </header>

    <main class="layout">
      <div class="layout__left">
        <h2 class="section-title">Что хочу получить</h2>
        <p class="section-sub">Сколько конфет «стоит» каждый предмет. ★ — предмет, ради которого обмены считаются в первую очередь.</p>
        <div class="slots-row">
          <WantedSlot
            v-for="(it, i) in state.items"
            :key="it.id"
            :item="it"
            :index="i"
            :reach="result?.items[it.id]"
            :complete="result?.complete ?? true"
            :in-plan="planIds.has(it.id)"
          />
        </div>
        <PriorityPanel />
        <PlanPanel />
      </div>
      <CauldronPanel class="layout__right" />
    </main>

    <ScreenshotImport />
    <div v-if="dragging" class="drop-hint">Отпустите скриншот лавки</div>
    <Transition name="toast">
      <div v-if="shareNote" class="toast" role="status">{{ shareNote }}</div>
    </Transition>

    <footer class="foot">
      Скриншот лавки из игры можно вставить на страницу (Ctrl+V) или перетащить — конфеты, рецепты и цены заполнятся сами.
      «✎ Рецепты» — поменять рецепты недели, вместимость котла и глубину поиска. Данные хранятся в вашем браузере.
      Картинки — Valve / Dota 2, получены через API Liquipedia. Фанатский инструмент, не связан с Valve.
    </footer>
  </div>
</template>
