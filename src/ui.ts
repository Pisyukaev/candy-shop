import { ref } from 'vue'

/** Edit mode reveals palettes, limits, names and delete buttons. */
export const editing = ref(false)

/** When set, the plan panel shows the shortest path to this item instead of the best plan. */
export const focusedItemId = ref<string | null>(null)
