<script setup lang="ts">
import { CANDY_TYPES } from '../domain/candies'
import { candyName } from '../i18n'

withDefaults(defineProps<{ type: number; size?: number; dim?: boolean }>(), { size: 32, dim: false })
</script>

<template>
  <img
    class="candy"
    :class="{ 'candy--dim': dim }"
    :src="CANDY_TYPES[type].icon"
    :alt="candyName(CANDY_TYPES[type].id)"
    :title="candyName(CANDY_TYPES[type].id)"
    :width="size"
    :height="size"
    draggable="false"
  />
</template>
