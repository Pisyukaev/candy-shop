<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import WantedSlot from './components/WantedSlot.vue'
import PriorityPanel from './components/PriorityPanel.vue'
import CauldronPanel from './components/CauldronPanel.vue'
import PlanPanel from './components/PlanPanel.vue'
import ScreenshotImport from './components/ScreenshotImport.vue'
import UndoToast from './components/UndoToast.vue'
import { imageFrom, readScreenshot } from './composables/useScreenshotImport'
import logo from './assets/ui/logo.webp'
import { checkpoint, hadSavedState, replaceState, resetState, state } from './store'
import { clearSharedHash, decodeState, sharedData, shareUrl } from './share'
import { editing } from './ui'
import { locale, setLocale, t } from './i18n'
import { useSolver } from './composables/useSolver'

const { result } = useSolver()
const planIds = computed(() => new Set(result.value?.boughtItemIds ?? []))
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
    note(t().linkCopied)
  } catch {
    prompt(t().copyLinkPrompt, url)
  }
}

let askBeforeLoading = hadSavedState
async function loadShared() {
  const data = sharedData()
  if (!data) return
  clearSharedHash()
  const parsed = await decodeState(data)
  if (!parsed) {
    alert(t().linkBroken)
    return
  }
  if (askBeforeLoading && !confirm(t().confirmLoadShared)) return
  askBeforeLoading = true
  // the undo toast says the data was loaded and offers to go back
  checkpoint('shared')
  replaceState(parsed)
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

function reset() {
  if (confirm(t().confirmReset)) resetState()
}
</script>

<template>
  <div class="page">
    <header class="top">
      <img class="top__logo" :src="logo" alt="Dark Carnival" />
      <div class="top__titles">
        <h1 class="title">{{ t().title }}</h1>
        <p class="subtitle">{{ t().subtitle }}</p>
        <p class="paste-hint">
          {{ t().pasteHintBefore }} <kbd>Ctrl</kbd>+<kbd>V</kbd> {{ t().pasteHintAfter }}
        </p>
      </div>
      <nav class="toolbar">
        <button class="tool-btn" :class="{ 'tool-btn--on': editing }" :title="t().recipesBtnTitle" @click="editing = !editing">
          {{ editing ? t().doneBtn : t().recipesBtn }}
        </button>
        <button class="tool-btn" :title="t().screenshotBtnTitle" @click="shotInput?.click()">
          {{ t().screenshotBtn }}
        </button>
        <button class="tool-btn" :title="t().shareBtnTitle" @click="share">
          {{ t().shareBtn }}
        </button>
        <button class="tool-btn" :title="t().resetBtnTitle" @click="reset">{{ t().resetBtn }}</button>
        <div class="toolbar__row">
          <button class="tool-btn tool-btn--lang" :title="t().langBtnTitle" :lang="locale === 'ru' ? 'en' : 'ru'" @click="setLocale(locale === 'ru' ? 'en' : 'ru')">
            {{ locale === 'ru' ? 'EN' : 'RU' }}
          </button>
          <a
            class="tool-btn tool-btn--icon"
            href="https://github.com/Pisyukaev/candy-shop"
            target="_blank"
            rel="noopener"
            :title="t().githubTitle"
            :aria-label="t().githubTitle"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path
                fill="currentColor"
                d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"
              />
            </svg>
          </a>
        </div>
        <input ref="shotInput" type="file" accept="image/*" hidden @change="pickScreenshot" />
      </nav>
    </header>

    <main class="layout">
      <div class="layout__left">
        <h2 class="section-title">{{ t().wantedTitle }}</h2>
        <p class="section-sub">{{ t().wantedSub }}</p>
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
    <UndoToast />
    <div v-if="dragging" class="drop-hint">{{ t().dropHint }}</div>
    <Transition name="toast">
      <div v-if="shareNote" class="toast" role="status">{{ shareNote }}</div>
    </Transition>

    <footer class="foot">{{ t().footer }}</footer>
  </div>
</template>
