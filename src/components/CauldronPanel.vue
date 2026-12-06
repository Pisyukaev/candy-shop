<script setup lang="ts">
import { computed } from 'vue'
import CandyIcon from './CandyIcon.vue'
import CandyStepper from './CandyStepper.vue'
import RecipeRow from './RecipeRow.vue'
import CustomRecipeRow from './CustomRecipeRow.vue'
import cauldron from '../assets/ui/cauldron.webp'
import { CANDY_TYPES, total, zeros } from '../domain/candies'
import { addRecipe, checkpoint, state } from '../store'
import { editing } from '../ui'
import { candyName, t } from '../i18n'
import { useSolver } from '../composables/useSolver'

const { result, running, runSolver } = useSolver()

const count = computed(() => total(state.inventory))
const slots = computed(() => {
  const list: number[] = []
  state.inventory.forEach((n, t) => {
    for (let i = 0; i < n; i++) list.push(t)
  })
  const size = Math.max(state.capacity, list.length)
  return Array.from({ length: Math.ceil(size / 10) * 10 }, (_, i) => (i < list.length ? list[i] : i < size ? -1 : -2))
})

/** How many times each recipe is used in the current best plan. */
const usage = computed(() => {
  const m = new Map<string, number>()
  for (const s of result.value?.plan ?? []) if (s.kind === 'exchange') m.set(s.recipeId, (m.get(s.recipeId) ?? 0) + 1)
  return m
})

function clearCauldron() {
  checkpoint('clear')
  state.inventory = zeros()
}

const change = (t: number, d: number) => {
  const v = state.inventory.slice()
  v[t] = Math.max(0, v[t] + d)
  state.inventory = v
  state.capacity = Math.max(state.capacity, total(v))
}
</script>

<template>
  <aside class="cauldron">
    <i class="rivet rivet--tl" /><i class="rivet rivet--tr" /><i class="rivet rivet--bl" /><i class="rivet rivet--br" />

    <header class="cauldron__head">
      <img class="cauldron__pot" :src="cauldron" alt="" />
      <div class="cauldron__count">
        <strong>{{ count }}</strong>
        <span>{{ t().candiesLabel }}</span>
      </div>
      <button class="pill-btn" :disabled="running" @click="runSolver">
        <i class="pill-btn__bolt" />{{ running ? t().calculating : t().calculate }}<i class="pill-btn__bolt" />
      </button>
    </header>

    <h2 class="wood-title">{{ t().yourCandies }}</h2>
    <div class="slots">
      <template v-for="(k, i) in slots" :key="i">
        <button v-if="k >= 0" class="slot slot--full" :title="t().slotRemove(candyName(CANDY_TYPES[k].id))" @click="change(k, -1)">
          <CandyIcon :type="k" :size="38" />
        </button>
        <span v-else class="slot" :class="{ 'slot--locked': k === -2 }" />
      </template>
    </div>
    <div class="inv-steppers">
      <CandyStepper
        v-for="(c, t) in CANDY_TYPES"
        :key="c.id"
        :type="t"
        :model-value="state.inventory[t]"
        :size="40"
        @update:model-value="change(t, $event - state.inventory[t])"
      />
    </div>
    <p class="inv-steppers__foot">
      {{ t().invFoot }}
      <button v-if="count" class="btn-link btn-link--danger" @click="clearCauldron">{{ t().clearCauldron }}</button>
    </p>

    <h2 class="wood-title">{{ t().exchangeTitle }}</h2>
    <p class="wood-sub">{{ t().exchangeSub }}</p>
    <RecipeRow
      v-for="(r, i) in state.recipes"
      :key="r.id"
      :recipe="r"
      :index="i"
      :used-in-plan="usage.get(r.id) ?? 0"
      @remove="state.recipes.splice(i, 1)"
    />
    <button v-if="editing" class="btn-link" @click="addRecipe">{{ t().addRecipe }}</button>

    <h3 class="wood-caption">{{ t().customRecipe }} <span v-if="usage.get('custom')" class="recipe__plan">×{{ usage.get('custom') }}</span></h3>
    <CustomRecipeRow />

    <div v-if="editing" class="cauldron__settings">
      <label>{{ t().capacity }} <input v-model.number="state.capacity" class="field field--num" type="number" min="1" max="99" /></label>
      <label :title="t().maxExchangesTitle">{{ t().maxExchanges }} <input v-model.number="state.maxExchanges" class="field field--num" type="number" min="1" max="80" /></label>
      <label class="check"><input v-model="state.autoSolve" type="checkbox" /> {{ t().autoSolve }}</label>
    </div>
  </aside>
</template>
