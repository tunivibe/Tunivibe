<script setup lang="ts">
import { TvIcon } from '@tunivibe/ui'

/** Payment, delivery and returns, right after the close-up (features/home.md, "Bon à savoir"). */
const { t } = useI18n()
const facts = [
  { icon: 'pay-on-delivery', title: 'home.facts.payTitle', text: 'home.facts.payText' },
  { icon: 'delivery', title: 'home.facts.deliveryTitle', text: 'home.facts.deliveryText' },
  { icon: 'returns', title: 'home.facts.returnsTitle', text: 'home.facts.returnsText' },
] as const
</script>

<template>
  <ul class="facts" :aria-label="t('home.facts.label')">
    <li v-for="fact in facts" :key="fact.icon" class="facts__item">
      <TvIcon :name="fact.icon" :size="28" class="facts__icon" />
      <div>
        <b class="facts__title">{{ t(fact.title) }}</b>
        <span class="facts__text">{{ t(fact.text) }}</span>
      </div>
    </li>
  </ul>
</template>

<style scoped>
/* From the preview's .facts */
.facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: 72px var(--tv-gutter);
  list-style: none;
}

.facts__item {
  display: flex;
  gap: 16px;
}

.facts__icon {
  flex: none;
}

.facts__title {
  display: block;
  font-size: var(--tv-size-lead);
  font-weight: 600;
  line-height: 1.5;
}

.facts__text {
  color: var(--tv-text-muted);
}

@media (max-width: 720px) {
  .facts {
    grid-template-columns: none;
    gap: 20px;
    padding-block: 48px;
  }
}
</style>
