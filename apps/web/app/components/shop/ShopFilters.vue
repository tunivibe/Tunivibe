<script setup lang="ts">
import type { ShopDoor, Size } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import type { ShopFilters, ShopPart, ShopSort, ShopView } from '~/utils/shop'

/**
 * The shop's filters (features/shop.md, "The filters"): a form whose controls carry the
 * address's keys, so it works without JavaScript; with it, every change applies at once.
 * `panel`: the phone's panel, with the sort and without its own "Tout effacer".
 */
const props = defineProps<{ door: ShopDoor; view: ShopView; prefix: string; panel?: boolean }>()
const emit = defineEmits<{ change: [change: Partial<ShopFilters>, keepShown?: boolean] }>()
const { t, locale } = useI18n()
const NuxtLink = resolveComponent('NuxtLink')
const localePath = useLocalePath()
const applied = computed(() => props.view.applied)
const english = computed(() => locale.value === 'en')
const id = (name: string) => `${props.prefix}-${name}`

// Homme and Femme are two pages: the links keep the other filters and the sort
const doorQuery = computed(() => writeShopQuery({ ...applied.value, shown: 12 }, props.door))
const doors = computed(() => [
  { door: 'men' as const, name: 'homme', label: t('page.men') },
  { door: 'women' as const, name: 'femme', label: t('page.women') },
])
const parts = computed<{ value: ShopPart | null; label: string }[]>(() => [
  { value: null, label: t('shop.wholeDrop') },
  { value: 'men', label: t('page.men') },
  { value: 'women', label: t('page.women') },
])
const sorts = computed<ShopSort[]>(() => (props.door === 'drop' ? ['drop', 'new', 'price-up', 'price-down'] : ['new', 'price-up', 'price-down']))
const clearQuery = computed(() => writeShopQuery({ ...readShopQuery({}, props.door), sort: applied.value.sort }, props.door))

function toggle<T>(list: T[], value: T, on: boolean): T[] {
  return on ? [...list, value] : list.filter((one) => one !== value)
}
const checked = (event: Event) => (event.target as HTMLInputElement).checked
const onSize = (size: Size, event: Event) => emit('change', { sizes: toggle(applied.value.sizes, size, checked(event)) })
const onColour = (key: string, event: Event) => emit('change', { colours: toggle(applied.value.colours, key, checked(event)) })

// The price applies when leaving the field or pressing Enter: typing "120" never filters on "1"
const min = ref('')
const max = ref('')
watch(
  () => [applied.value.min, applied.value.max] as const,
  ([low, high]) => {
    min.value = low === null ? '' : String(low)
    max.value = high === null ? '' : String(high)
  },
  { immediate: true },
)
const dinars = (text: string) => (/^\d{1,9}$/.test(text.trim()) ? Number(text.trim()) : null)
function onPrice() {
  const low = dinars(min.value)
  const high = dinars(max.value)
  if (low !== applied.value.min || high !== applied.value.max) emit('change', { min: low, max: high })
}
</script>

<template>
  <form class="shop-filters" method="get" :aria-label="t('shop.filters')" @submit.prevent="onPrice">
    <div v-if="panel" class="shop-filters__group">
      <label class="shop-filters__title" :for="id('sort')">{{ t('shop.sort') }}</label>
      <select :id="id('sort')" class="shop-filters__select" name="sort" @change="emit('change', { sort: ($event.target as HTMLSelectElement).value as ShopSort }, true)">
        <option v-for="sort in sorts" :key="sort" :value="sort" :selected="sort === applied.sort">{{ t(`shop.sorts.${sort}`) }}</option>
      </select>
    </div>

    <div class="shop-filters__group shop__category">
      <span :id="id('category')" class="shop-filters__title">{{ t('shop.category') }}</span>
      <nav v-if="door !== 'drop'" class="shop-filters__doors" :aria-labelledby="id('category')">
        <NuxtLink
          v-for="one in doors"
          :key="one.door"
          :to="localePath({ name: one.name, query: doorQuery })"
          :aria-current="one.door === door ? 'page' : undefined"
        >
          {{ one.label }}
        </NuxtLink>
      </nav>
      <div v-else class="shop-filters__options" role="radiogroup" :aria-labelledby="id('category')">
        <label v-for="part in parts" :key="part.value ?? 'all'" class="shop-filters__option">
          <input
            class="shop-filters__hidden"
            type="radio"
            name="part"
            :value="part.value ?? ''"
            :checked="applied.part === part.value"
            @change="emit('change', { part: part.value })"
          >
          <span class="shop-filters__box">{{ part.label }}</span>
        </label>
      </div>
    </div>

    <div class="shop-filters__group">
      <span :id="id('size')" class="shop-filters__title">{{ t('shop.size') }}</span>
      <div class="shop-filters__options" role="group" :aria-labelledby="id('size')">
        <label v-for="size in view.sizes" :key="size" class="shop-filters__option">
          <input class="shop-filters__hidden" type="checkbox" name="size" :value="size.toUpperCase()" :checked="applied.sizes.includes(size)" @change="onSize(size, $event)">
          <span class="shop-filters__box shop-filters__box--size">{{ size.toUpperCase() }}</span>
        </label>
      </div>
    </div>

    <div class="shop-filters__group">
      <span :id="id('colour')" class="shop-filters__title">{{ t('shop.colour') }}</span>
      <div class="shop-filters__options" role="group" :aria-labelledby="id('colour')">
        <label v-for="colour in view.colours" :key="colour.key" class="shop-filters__option">
          <input class="shop-filters__hidden" type="checkbox" name="colour" :value="colour.key" :checked="applied.colours.includes(colour.key)" @change="onColour(colour.key, $event)">
          <span class="shop-filters__box">
            <span class="shop-filters__dot" aria-hidden="true" :style="{ background: colour.hex }" />
            {{ english ? colour.nameEn : colour.nameFr }}
          </span>
        </label>
      </div>
    </div>

    <div class="shop-filters__group">
      <span :id="id('price')" class="shop-filters__title">{{ t('shop.price') }}</span>
      <div class="shop-filters__price" role="group" :aria-labelledby="id('price')">
        <span class="shop-filters__field">
          <label :for="id('min')">{{ t('shop.from') }}</label>
          <input :id="id('min')" v-model="min" class="shop-filters__input" name="min" type="text" inputmode="numeric" autocomplete="off" @change="onPrice">
        </span>
        <span class="shop-filters__field">
          <label :for="id('max')">{{ t('shop.to') }}</label>
          <input :id="id('max')" v-model="max" class="shop-filters__input" name="max" type="text" inputmode="numeric" autocomplete="off" @change="onPrice">
        </span>
      </div>
    </div>

    <div class="shop-filters__group shop-filters__group--tight">
      <label class="shop-filters__check">
        <input type="checkbox" name="available" value="1" :checked="applied.available" @change="emit('change', { available: checked($event) })">
        {{ t('shop.hideSoldOut') }}
      </label>
    </div>

    <div v-if="!panel" class="shop-filters__group shop-filters__group--end">
      <!-- Without JavaScript only: the page's head shows it -->
      <TvButton class="shop__apply" type="submit" variant="secondary" size="md">{{ t('shop.apply') }}</TvButton>
      <TvButton class="shop__clear" :as="NuxtLink" variant="secondary" size="md" icon="close" :to="{ query: clearQuery }" replace>{{ t('shop.clearAll') }}</TvButton>
    </div>
  </form>
</template>

<style scoped>
/* From the design's Shop-v2 filter column (.side, .opt, .opt-box, .dot) */
.shop-filters {
  display: flex;
  flex-direction: column;
}

.shop-filters__group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 24px 0;
  border-top: 1px solid var(--tv-divider);
}

.shop-filters__group:first-child {
  padding-top: 0;
  border-top: 0;
}

.shop-filters__group--tight {
  padding: 12px 0;
}

.shop-filters__group--end {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
  padding: 12px 0 0;
}

.shop-filters__title {
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.shop-filters__doors {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.shop-filters__doors a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 2px;
  text-underline-offset: 7px;
  transition: text-decoration-color var(--tv-dur-hover) ease;
}

.shop-filters__doors a[aria-current='page'] {
  font-weight: 600;
  text-decoration-color: currentColor;
}

.shop-filters__options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.shop-filters__option {
  position: relative;
  display: inline-flex;
  cursor: pointer;
}

.shop-filters__hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
}

.shop-filters__box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-width: 52px;
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  transition:
    background-color var(--tv-dur-hover) ease,
    color var(--tv-dur-hover) ease,
    transform var(--tv-dur-press) var(--tv-ease);
}

.shop-filters__box--size {
  font-weight: 600;
}

.shop-filters__option:active .shop-filters__box {
  transform: scale(0.97);
}

.shop-filters__hidden:checked + .shop-filters__box {
  background: var(--tv-text);
  color: var(--tv-page);
}

.shop-filters__hidden:focus-visible + .shop-filters__box {
  outline: 2px solid var(--tv-focus);
  outline-offset: 2px;
}

.shop-filters__dot {
  flex: none;
  width: 18px;
  height: 18px;
  border: 1px solid var(--tv-divider);
  border-radius: 50%;
}

.shop-filters__price {
  display: flex;
  align-items: flex-end;
  gap: 12px;
}

.shop-filters__field {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  font-size: var(--tv-size-small);
  color: var(--tv-text-muted);
}

.shop-filters__input,
.shop-filters__select {
  box-sizing: border-box;
  width: 100%;
  height: 48px;
  padding: 0 40px 0 12px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  background-color: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  font-size: max(16px, 1em);
}

.shop-filters__select {
  cursor: pointer;
}

.shop-filters__check {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  cursor: pointer;
}

.shop-filters__check input {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--tv-text);
}

.shop__apply {
  display: none;
}

@media (hover: hover) {
  .shop-filters__doors a:hover {
    text-decoration-color: currentColor;
  }

  .shop-filters__hidden:not(:checked) + .shop-filters__box:hover {
    background: color-mix(in srgb, var(--tv-text) 6%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .shop-filters__box {
    transition: none;
  }

  .shop-filters__option:active .shop-filters__box {
    transform: none;
  }
}
</style>
