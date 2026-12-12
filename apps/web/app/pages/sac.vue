<script setup lang="ts">
import { useBag } from '~/stores/bag'

/** The bag as a page, for a direct link (features/bag.md); everywhere else the header opens the panel. */
const { t } = useI18n()
const store = useBag()
onMounted(() => void store.show())
useHead({ title: () => `${t('bag.title')} · TUNIVIBE` })
</script>

<template>
  <section class="bag-page">
    <h1 class="bag-page__title">{{ t('bag.title') }}</h1>
    <ClientOnly>
      <BagContents />
    </ClientOnly>
  </section>
</template>

<style scoped>
.bag-page {
  box-sizing: border-box;
  max-width: 640px;
  margin: 0 auto;
  padding: 24px var(--tv-gutter) var(--tv-section-space);
}

.bag-page__title {
  margin: 0;
  padding-bottom: 0.1em;
  font-family: var(--tv-font-display);
  font-size: var(--tv-size-page-title);
  font-weight: 400;
  line-height: 1.05;
}
</style>
