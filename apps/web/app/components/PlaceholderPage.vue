<script setup lang="ts">
/** A page whose feature isn't built yet: only its title, until the feature replaces it. */
const props = defineProps<{ title: string }>()

useHead({ title: () => `${props.title} · TUNIVIBE` })
</script>

<template>
  <section class="placeholder">
    <h1 class="placeholder__title">{{ title }}</h1>
  </section>
</template>

<style scoped>
.placeholder {
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: var(--tv-section-space) var(--tv-gutter);
}

.placeholder__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: var(--tv-size-page-title);
  font-weight: 400;
  line-height: 1.05;
}
</style>
