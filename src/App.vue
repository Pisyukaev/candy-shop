<script setup lang="ts">
import { computed, ref } from 'vue'
import WantedSlot from './components/WantedSlot.vue'
import PriorityPanel from './components/PriorityPanel.vue'
import CauldronPanel from './components/CauldronPanel.vue'
import PlanPanel from './components/PlanPanel.vue'
import logo from './assets/ui/logo.webp'
import { parseState, replaceState, resetState, state } from './store'
import { editing } from './ui'
import { useSolver } from './composables/useSolver'

const { result } = useSolver()
const planIds = computed(() => new Set(result.value?.boughtItemIds ?? []))
const fileInput = ref<HTMLInputElement | null>(null)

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
        <button class="tool-btn" title="Сохранить в файл" @click="exportState">Экспорт</button>
        <button class="tool-btn" title="Загрузить из файла" @click="fileInput?.click()">Импорт</button>
        <button class="tool-btn" title="Сбросить к значениям по умолчанию" @click="reset">Сброс</button>
        <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="importState" />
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

    <footer class="foot">
      «✎ Рецепты» — поменять рецепты недели, вместимость котла и глубину поиска. Данные хранятся в вашем браузере.
      Картинки — Valve / Dota 2, получены через API Liquipedia. Фанатский инструмент, не связан с Valve.
    </footer>
  </div>
</template>
