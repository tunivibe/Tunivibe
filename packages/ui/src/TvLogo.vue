<script setup lang="ts">
import { computed } from 'vue'

/** The logo is set in Sedgwick Ave Display; under 22px its letters would be under about 17px high. */
const MIN_SIZE = 22

const props = withDefaults(defineProps<{ size?: number }>(), { size: 32 })

const fontSize = computed(() => `${Math.max(MIN_SIZE, props.size)}px`)
</script>

<template>
  <span class="tv-logo" :style="{ fontSize }">TUNIVIBE</span>
</template>

<style scoped>
.tv-logo {
  display: inline-block;
  font-family: var(--tv-font-display);
  font-weight: 400;
  line-height: 1.1;
  letter-spacing: 0;
  white-space: nowrap;
}
</style>
