<script setup lang="ts">
import type { StoreHoodieDetail } from '@tunivibe/schemas'

/**
 * The folded sections (features/hoodie-page.md): native `<details>`, the first open. A section
 * without text is left out; the hoodie's texts are in French only (D-015), marked so.
 */
const props = defineProps<{ hoodie: StoreHoodieDetail }>()
const { t } = useI18n()
const localePath = useLocalePath()

const sections = computed(() =>
  [
    { key: 'description', title: t('hoodie.description'), text: props.hoodie.description },
    { key: 'fit', title: t('hoodie.fit'), text: props.hoodie.fit },
    { key: 'delivery', title: t('hoodie.delivery'), text: null },
    { key: 'care', title: t('hoodie.care'), text: props.hoodie.care },
  ].filter((section) => section.text === null || section.text.trim() !== ''),
)
</script>

<template>
  <div class="hoodie-sections">
    <details v-for="(section, index) in sections" :key="section.key" class="hoodie-sections__item" :open="index === 0">
      <summary class="hoodie-sections__title">{{ section.title }}</summary>
      <p v-if="section.text !== null" class="hoodie-sections__text" lang="fr">{{ section.text }}</p>
      <div v-else class="hoodie-sections__text">
        <p>{{ t('home.facts.deliveryText') }}</p>
        <p>{{ t('home.facts.returnsText') }}</p>
        <p class="hoodie-sections__links">
          <NuxtLink :to="localePath('aide-livraison')">{{ t('page.delivery') }}</NuxtLink>
          <NuxtLink :to="localePath('aide-retours')">{{ t('page.returns') }}</NuxtLink>
        </p>
      </div>
    </details>
  </div>
</template>

<style scoped>
/* From the design's Product-v2: lines between the sections, the title and its sign */
.hoodie-sections__item {
  border-top: 1px solid var(--tv-divider);
}

.hoodie-sections__item:last-child {
  border-bottom: 1px solid var(--tv-divider);
}

.hoodie-sections__title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  min-height: 56px;
  padding: 16px 0;
  font-weight: 600;
  list-style: none;
  cursor: pointer;
}

.hoodie-sections__title::-webkit-details-marker {
  display: none;
}

.hoodie-sections__title::after {
  flex: none;
  width: 10px;
  height: 10px;
  margin-right: 4px;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  content: '';
  transform: translateY(-3px) rotate(45deg);
  transition: transform var(--tv-dur-hover) var(--tv-ease);
}

.hoodie-sections__item[open] > .hoodie-sections__title::after {
  transform: translateY(2px) rotate(-135deg);
}

.hoodie-sections__text {
  max-width: 520px;
  margin: 0;
  padding: 0 0 20px;
  color: var(--tv-text-muted);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.hoodie-sections__text p {
  margin: 0 0 8px;
}

.hoodie-sections__links {
  display: flex;
  gap: 24px;
}

.hoodie-sections__links a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--tv-text);
  font-weight: 600;
  text-decoration-thickness: 2px;
  text-underline-offset: 7px;
}

@media (prefers-reduced-motion: reduce) {
  .hoodie-sections__title::after {
    transition: none;
  }
}
</style>
