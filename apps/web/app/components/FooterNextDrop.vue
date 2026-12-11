<script setup lang="ts">
import type { StoreAnnouncement } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { inSentence } from '~/utils/drop-name'
import { formatDropMoment, formatTimeLeft, type StoreLanguage } from '~/utils/store-time'

// While a drop is announced, it takes the about line's place in the footer (features/home.md)
const props = defineProps<{ next: StoreAnnouncement }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { left, zero } = useCountdown(toRef(props, 'next'))
const shown = useState<string | null>('shown-drop', () => null)
const language = computed(() => locale.value as StoreLanguage)
const NuxtLink = resolveComponent('NuxtLink')
</script>

<template>
  <div class="next-drop">
    <h2 class="next-drop__name">{{ next.name }}</h2>
    <p class="next-drop__when">{{ formatDropMoment(next.releaseAt, language, 'long') }}</p>
    <p class="next-drop__left">
      <template v-if="zero">{{ t('band.out', { name: next.name }) }}</template>
      <time v-else :datetime="next.releaseAt">{{ formatTimeLeft(left, language) }}</time>
    </p>
    <!-- The page says which drop it shows after the footer is drawn on the server: the button is the browser's -->
    <ClientOnly>
      <TvButton v-if="shown" :as="NuxtLink" :to="localePath('nouveau-drop')">
        {{ t('home.seeDrop', { name: inSentence(shown) }) }}
      </TvButton>
    </ClientOnly>
  </div>
</template>

<style scoped>
/* From the preview's .soon */
.next-drop__name {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: clamp(52px, 5.4vw, 80px);
  font-weight: 400;
  line-height: 1;
}

.next-drop__when {
  margin: clamp(26px, 2.7vw, 40px) 0 0;
  font-family: var(--tv-font-hand);
  font-size: clamp(22px, 2vw, 28px);
  color: var(--tv-text-muted);
}

.next-drop__left {
  margin: 6px 0 24px;
  font-size: 20px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  word-spacing: 0.1em;
}

.next-drop :deep(.tv-button) {
  max-width: 100%;
  /* A drop's name may be long: the button wraps rather than widen the page */
  white-space: normal;
  text-align: center;
}

@media (hover: hover) {
  .next-drop :deep(.tv-button--primary:hover) {
    background: var(--tv-text);
    color: var(--tv-page);
  }
}
</style>
