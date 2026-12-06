<script setup lang="ts">
withDefaults(defineProps<{ text: string; size?: number }>(), { size: 18 })
</script>

<template>
  <span class="tv-tape" :style="{ fontSize: `${size}px` }">{{ text }}</span>
</template>

<style scoped>
/* The label that carries a hoodie's line (brand.md, "Tape label") */
.tv-tape {
  display: block;
  width: fit-content;
  max-width: 100%;
  padding: 0 0.5em 0.12em;
  background: var(--tv-text);
  color: var(--tv-page);
  font-family: var(--tv-font-hand);
  font-weight: 400;
  line-height: 1.25;
  overflow-wrap: anywhere;
  transform: rotate(-1.5deg);
  transform-origin: 0 50%;
}
</style>
