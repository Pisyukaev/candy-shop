<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CandyRow from './CandyRow.vue'
import { CANDY_TYPES, total } from '../domain/candies'
import { closeScreenshotImport, screenshotImport } from '../composables/useScreenshotImport'
import { applyScreenshot } from '../store'

const imp = screenshotImport
const result = computed(() => imp.value?.result)

const useInventory = ref(true)
const useRecipes = ref(true)
const useItems = ref(true)

watch(result, (r) => {
  useInventory.value = !!r?.inventory
  useRecipes.value = !!r?.recipes.length
  useItems.value = !!r?.items.some((c) => total(c) > 0)
})

/** Editable copies of the names read from the picture (empty = keep / default name). */
const names = ref<string[]>([])
watch(
  () => imp.value?.names,
  (n) => (names.value = n ? n.slice() : []),
)

const nothing = computed(() => !useInventory.value && !useRecipes.value && !useItems.value)

/** Colour of the frame around a found candy (by type), so a wrong type stands out on the picture. */
const FRAME = ['#9be35a', '#ff8a8a', '#6fd0ff', '#d8d8e8', '#b48cff']

function apply() {
  const r = result.value
  if (!r) return
  applyScreenshot({
    inventory: useInventory.value && r.inventory ? r.inventory : undefined,
    recipes: useRecipes.value ? r.recipes : undefined,
    items: useItems.value ? r.items.slice(0, 3) : undefined,
    names: useItems.value ? names.value.map((n) => n.trim()) : undefined,
  })
  closeScreenshotImport()
}

const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && imp.value) closeScreenshotImport()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div v-if="imp" class="shot" role="dialog" aria-modal="true" aria-label="Распознавание скриншота" @click.self="closeScreenshotImport">
    <div class="shot__box">
      <header class="shot__head">
        <h2 class="shot__title">Скриншот лавки</h2>
        <button class="shot__close" title="Закрыть (Esc)" @click="closeScreenshotImport">✕</button>
      </header>

      <div class="shot__body">
        <figure class="shot__pic">
          <div class="shot__frame">
          <img :src="imp.preview" alt="Скриншот" />
          <svg v-if="result && imp.width" class="shot__marks" :viewBox="`0 0 ${imp.width} ${imp.height}`" preserveAspectRatio="none">
            <rect
              v-for="(d, i) in result.detections"
              :key="i"
              :x="d.x - d.size / 2"
              :y="d.y - d.size / 2"
              :width="d.size"
              :height="d.size"
              rx="4"
              :stroke="FRAME[d.type]"
              :stroke-dasharray="d.score - d.runnerUp < 0.05 ? '4 3' : undefined"
            >
              <title>{{ CANDY_TYPES[d.type].name }} · {{ Math.round(d.score * 100) }}%</title>
            </rect>
          </svg>
          </div>
          <figcaption v-if="result">
            Рамки — найденные конфеты, цвет — вид. Найдено {{ result.detections.length }} за {{ (result.ms / 1000).toFixed(1) }} с.
          </figcaption>
        </figure>

        <section class="shot__data">
          <p v-if="imp.status === 'reading'" class="shot__status">Ищу конфеты на картинке…</p>
          <p v-else-if="imp.status === 'error'" class="shot__status status--no">{{ imp.error }}</p>

          <template v-if="result">
            <ul v-if="result.warnings.length" class="shot__warn">
              <li v-for="w in result.warnings" :key="w">{{ w }}</li>
            </ul>

            <label class="shot__part" :class="{ 'shot__part--off': !useInventory }">
              <input v-model="useInventory" type="checkbox" :disabled="!result.inventory" />
              <span class="shot__label">Ваши конфеты</span>
              <CandyRow v-if="result.inventory" :model-value="result.inventory" :size="24" empty="пусто" />
              <span v-else class="shot__none">не найдены</span>
            </label>

            <label class="shot__part" :class="{ 'shot__part--off': !useRecipes }">
              <input v-model="useRecipes" type="checkbox" :disabled="!result.recipes.length" />
              <span class="shot__label">Рецепты недели</span>
              <span v-if="!result.recipes.length" class="shot__none">не найдены</span>
            </label>
            <ol v-if="result.recipes.length" class="shot__list" :class="{ 'shot__part--off': !useRecipes }">
              <li v-for="(r, i) in result.recipes" :key="i">
                <CandyRow :model-value="r.in" :size="22" />
                <span class="shot__arrow">→</span>
                <CandyRow :model-value="r.out" :size="22" />
              </li>
            </ol>

            <label class="shot__part" :class="{ 'shot__part--off': !useItems }">
              <input v-model="useItems" type="checkbox" :disabled="!result.items.length" />
              <span class="shot__label">Предметы</span>
              <span v-if="!result.items.length" class="shot__none">не найдены</span>
            </label>
            <ol v-if="result.items.length" class="shot__list" :class="{ 'shot__part--off': !useItems }">
              <li v-for="(c, i) in result.items.slice(0, 3)" :key="i" class="shot__item">
                <input
                  v-if="imp.namesStatus === 'done'"
                  v-model="names[i]"
                  class="shot__name"
                  :placeholder="`Предмет ${i + 1}`"
                  :aria-label="`Название предмета ${i + 1}`"
                />
                <span v-else class="shot__name shot__name--wait">
                  {{ imp.namesStatus === 'error' ? 'название не прочитано' : 'читаю название…' }}
                </span>
                <CandyRow :model-value="c" :size="22" empty="—" />
              </li>
            </ol>
            <p class="shot__hint">
              «Свой рецепт» и ограничения рецептов не меняются. Названия прочитаны автоматически — поправьте, если
              есть опечатки. При первом распознавании загружается модуль чтения текста (несколько мегабайт).
            </p>
          </template>
        </section>
      </div>

      <footer class="shot__foot">
        <button class="tool-btn" @click="closeScreenshotImport">Отмена</button>
        <button class="tool-btn tool-btn--on" :disabled="!result || nothing" @click="apply">Применить</button>
      </footer>
    </div>
  </div>
</template>
