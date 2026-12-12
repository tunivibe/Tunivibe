<script setup lang="ts">
import { formatPrice } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'

/** On a phone, the bar at the bottom once "Ajouter au sac" has left the screen (features/hoodie-page.md). */
defineProps<{ label: string; priceMillimes: number; action: string; disabled: boolean; problem?: string | null }>()
const emit = defineEmits<{ add: [] }>()
const { locale } = useI18n()
</script>

<template>
  <div class="hoodie-bar">
    <!-- Why a piece wasn't added, next to the button pressed (features/bag.md). Read out by the page's own line -->
    <p v-if="problem" class="hoodie-bar__problem" aria-hidden="true">{{ problem }}</p>
    <div class="hoodie-bar__what">
      <span class="hoodie-bar__label">{{ label }}</span>
      <b>{{ formatPrice(priceMillimes, locale === 'en' ? 'en' : 'fr') }}</b>
    </div>
    <TvButton class="hoodie-bar__add" size="lg" :disabled="disabled" @click="emit('add')">{{ action }}</TvButton>
  </div>
</template>

<style scoped>
/* From the design's Product-phone .buybar */
.hoodie-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 12px var(--tv-gutter) calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--tv-divider);
  background: var(--tv-page);
  animation: hoodie-bar-in var(--tv-dur-enter) var(--tv-ease);
}

.hoodie-bar__problem {
  flex: 1 0 100%;
  margin: 0;
  color: var(--tv-error);
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.hoodie-bar__what {
  display: flex;
  flex: none;
  flex-direction: column;
  max-width: 45%;
}

.hoodie-bar__label {
  overflow: hidden;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hoodie-bar__add {
  flex: 1 1 auto;
  min-height: 56px;
}

@media (min-width: 880px) {
  .hoodie-bar {
    display: none;
  }
}

@keyframes hoodie-bar-in {
  from {
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hoodie-bar {
    animation: none;
  }
}
</style>
