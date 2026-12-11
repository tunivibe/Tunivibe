<script setup lang="ts">
import { TvButton } from '@tunivibe/ui'
import type { ShopFilters, ShopView } from '~/utils/shop'

/** No hoodie matches the filters (features/shop.md, "Nothing matches"; the design's Shop-empty-v2). */
const props = defineProps<{ view: ShopView }>()
const emit = defineEmits<{ change: [change: Partial<ShopFilters>]; clear: [] }>()
const { t, locale } = useI18n()

const chips = computed(() => {
  const { applied, colours } = props.view
  const list: { key: string; label: string; remove: Partial<ShopFilters> }[] = []
  if (applied.part) list.push({ key: 'part', label: t(applied.part === 'men' ? 'page.men' : 'page.women'), remove: { part: null } })
  for (const size of applied.sizes) {
    list.push({ key: `size-${size}`, label: t('shop.sizeChip', { size: size.toUpperCase() }), remove: { sizes: applied.sizes.filter((one) => one !== size) } })
  }
  for (const key of applied.colours) {
    const colour = colours.find((one) => one.key === key)
    const label = colour ? (locale.value === 'en' ? colour.nameEn : colour.nameFr) : key
    list.push({ key: `colour-${key}`, label, remove: { colours: applied.colours.filter((one) => one !== key) } })
  }
  const { min, max } = applied
  if (min !== null || max !== null) {
    const label = min !== null && max !== null ? t('shop.priceRange', { min, max }) : min !== null ? t('shop.priceFrom', { min }) : t('shop.priceTo', { max })
    list.push({ key: 'price', label, remove: { min: null, max: null } })
  }
  if (applied.available) list.push({ key: 'available', label: t('shop.inStockOnly'), remove: { available: false } })
  return list
})
</script>

<template>
  <div class="shop-empty">
    <p class="shop-empty__title">{{ t('shop.noMatch') }}</p>
    <p class="shop-empty__help">{{ t('shop.noMatchHelp') }}</p>
    <ul class="shop-empty__chips">
      <li v-for="chip in chips" :key="chip.key">
        <button class="shop-empty__chip" type="button" :aria-label="t('shop.remove', { filter: chip.label })" @click="emit('change', chip.remove)">
          {{ chip.label }}
          <span aria-hidden="true">×</span>
        </button>
      </li>
    </ul>
    <TvButton variant="secondary" size="md" @click="emit('clear')">{{ t('shop.clearAll') }}</TvButton>
  </div>
</template>

<style scoped>
/* From the design's Shop-empty-v2 */
.shop-empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  max-width: 560px;
  padding: 48px 0;
}

.shop-empty__title {
  margin: 0;
  font-size: var(--tv-size-section);
  font-weight: 600;
  line-height: 1.2;
}

.shop-empty__help {
  margin: 0;
  color: var(--tv-text-muted);
}

.shop-empty__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0;
  padding: 0;
  list-style: none;
}

.shop-empty__chip {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  background: transparent;
  color: var(--tv-text);
  font: inherit;
  cursor: pointer;
  transition:
    background-color var(--tv-dur-hover) ease,
    transform var(--tv-dur-press) var(--tv-ease);
}

.shop-empty__chip:active {
  transform: scale(0.97);
}

@media (hover: hover) {
  .shop-empty__chip:hover {
    background: color-mix(in srgb, var(--tv-text) 6%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .shop-empty__chip {
    transition: none;
  }

  .shop-empty__chip:active {
    transform: none;
  }
}
</style>
