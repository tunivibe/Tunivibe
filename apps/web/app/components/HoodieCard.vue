<script setup lang="ts">
import { formatPrice, type PhotoDto, type Size, type StoreHoodie } from '@tunivibe/schemas'
import { TvTape } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'
import { bagProblemKey } from '~/utils/bag'

/**
 * A hoodie on sale (features/home.md, "The drop"; features/shop.md, "The cards"). The whole
 * card opens its page. The shop adds the sizes of the colour shown, and "Nouveau".
 */
const props = defineProps<{
  hoodie: StoreHoodie
  sizes?: { size: Size; inStock: boolean }[]
  isNew?: boolean
  /** Where it leads; the hoodie's page by default */
  to?: string
  /** The quick size buttons (features/bag.md): the colour shown, whose sizes in stock add to the bag */
  quickAdd?: { colour: string }
}>()
const { t, locale } = useI18n()
const hoodiePath = useHoodiePath()
const english = computed(() => locale.value === 'en')

const srcset = (photo: PhotoDto) => `${photo.urls.small} 480w, ${photo.urls.medium} 960w, ${photo.urls.large} 1600w`
// A size the customer holds in their bag is never sold out to them (features/bag.md)
const bag = useBag()
const seenSizes = computed(() =>
  props.sizes?.map((entry) => ({ size: entry.size, inStock: entry.inStock || (!!props.quickAdd && bag.ownHeld(props.hoodie.slug, props.quickAdd.colour, entry.size) > 0) })),
)
const allOut = computed(() => seenSizes.value?.every((entry) => !entry.inStock) ?? false)
const quickSizes = computed(() => (props.quickAdd ? (seenSizes.value ?? []).filter((entry) => entry.inStock) : []))
const problem = ref<string | null>(null)
async function addSize(size: Size, button: EventTarget | null) {
  if (!props.quickAdd) return
  problem.value = null
  const result = await bag.add(props.hoodie.slug, props.quickAdd.colour, size)
  if (!result) await bag.openPanel(button as HTMLElement | null)
  else if (result.reason !== 'busy') problem.value = t(bagProblemKey(result))
}
const sizesLabel = computed(() =>
  t('card.sizes', {
    list: (seenSizes.value ?? []).map(({ size, inStock }) => (inStock ? size.toUpperCase() : t('card.sizeOut', { size: size.toUpperCase() }))).join(', '),
  }),
)
const colours = computed(() =>
  t('home.colours', { names: props.hoodie.colours.map((colour) => (english.value ? colour.nameEn : colour.nameFr).toLowerCase()).join(', ') }),
)
</script>

<template>
  <div class="card">
  <NuxtLink class="card__link" :to="to ?? hoodiePath(hoodie.slug)">
    <span class="card__photo">
      <img
        v-if="hoodie.photo"
        :src="hoodie.photo.urls.medium"
        :srcset="srcset(hoodie.photo)"
        sizes="(max-width: 720px) 76vw, 25vw"
        :width="hoodie.photo.width"
        :height="hoodie.photo.height"
        :alt="hoodie.name"
        loading="lazy"
      >
      <img
        v-if="hoodie.second"
        class="card__second"
        :src="hoodie.second.urls.medium"
        :srcset="srcset(hoodie.second)"
        sizes="(max-width: 720px) 76vw, 25vw"
        :width="hoodie.second.width"
        :height="hoodie.second.height"
        alt=""
        loading="lazy"
      >
      <span v-if="hoodie.soldOut" class="card__sold">{{ t('home.soldOut') }}</span>
      <span v-else-if="isNew" class="card__new">{{ t('card.new') }}</span>
      <TvTape v-if="hoodie.line" class="card__line" :text="hoodie.line" :size="24" />
    </span>
    <span class="card__row">
      <span class="card__name">{{ hoodie.name }}</span>
      <span class="card__price">{{ formatPrice(hoodie.priceMillimes, english ? 'en' : 'fr') }}</span>
    </span>
    <span class="card__colours" role="img" :aria-label="colours">
      <i v-for="colour in hoodie.colours" :key="colour.hex + colour.nameFr" :style="{ background: colour.hex }" />
    </span>
    <span v-if="seenSizes && allOut" class="card__sizes">{{ t('card.soldOutEverywhere') }}</span>
    <span v-else-if="seenSizes" class="card__sizes" role="img" :aria-label="sizesLabel">
      <template v-for="(entry, index) in seenSizes" :key="entry.size">
        <template v-if="index">{{ ' ' }}</template>
        <span v-if="entry.inStock">{{ entry.size.toUpperCase() }}</span>
        <s v-else>{{ entry.size.toUpperCase() }}</s>
      </template>
    </span>
  </NuxtLink>
  <!-- Outside the link: buttons can't be inside one. Over the bottom of the photo, as in the design's shop -->
  <div v-if="quickSizes.length" class="card__quick" role="group" :aria-label="t('bag.quickAdd')">
    <button
      v-for="entry in quickSizes"
      :key="entry.size"
      type="button"
      :aria-label="t('bag.quickAddSize', { size: entry.size.toUpperCase() })"
      @click="addSize(entry.size, $event.currentTarget)"
    >
      {{ entry.size.toUpperCase() }}
    </button>
  </div>
  <p v-if="quickAdd" class="card__problem" role="status">{{ problem }}</p>
  </div>
</template>

<style scoped>
/* From the preview's .card, with the brand's dark label (features/home.md) */
.card {
  position: relative;
  container-type: inline-size;
}

.card__link {
  display: block;
  color: inherit;
  text-decoration: none;
}

/* The quick size buttons (the design's shop .tv-qa): over the bottom of the 3:4 photo, on pointing or focus. Above the
   hoodie's line, which sits there on these cards; never clickable while unseen */
.card__quick {
  position: absolute;
  z-index: 2;
  top: 0;
  right: 8px;
  left: 8px;
  display: flex;
  gap: 4px;
  margin-top: calc(133.333% - 8px);
  padding: 4px;
  background: var(--tv-page);
  opacity: 0;
  pointer-events: none;
  transform: translateY(-100%);
  transition: opacity var(--tv-dur-hover) var(--tv-ease);
}

.card:focus-within .card__quick {
  opacity: 1;
  pointer-events: auto;
}

/* A computer's (features/bag.md): on a touch screen, a tap on the photo would land on a size it can't see */
@media (hover: none) {
  .card__quick {
    display: none;
  }
}

.card__quick button {
  flex: 1;
  min-height: 44px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  font-size: var(--tv-size-small);
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--tv-dur-hover) var(--tv-ease);
}

.card__problem {
  margin: 6px 20px 0;
  color: var(--tv-error);
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.card__problem:empty {
  display: none;
}

.card__photo {
  position: relative;
  display: block;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: var(--tv-photo);
}

.card__photo img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 700ms var(--tv-ease), opacity 320ms var(--tv-ease);
}

.card__second {
  opacity: 0;
}

.card__line {
  position: absolute;
  left: 20px;
  bottom: 18px;
  z-index: 1;
  max-width: calc(100% - 40px);
  transition: transform 320ms var(--tv-ease);
}

.card__sold,
.card__new {
  position: absolute;
  top: 16px;
  left: 16px;
  z-index: 1;
  padding: 4px 10px;
  background: var(--tv-page);
  color: var(--tv-error);
  font-size: var(--tv-size-small);
  font-weight: 600;
}

/* The design's "New" tag, in the brand's burgundy (D-024) */
.card__new {
  background: var(--tv-accent);
  color: var(--tv-on-action);
}

.card__sizes {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  padding: 8px 20px 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
  letter-spacing: 0.02em;
}

.card__row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px 0;
  font-weight: 600;
}

.card__name {
  overflow-wrap: anywhere;
}

.card__price {
  font-weight: 400;
  white-space: nowrap;
}

.card__colours {
  display: flex;
  gap: 6px;
  padding: 10px 20px 0;
}

.card__colours i {
  width: 14px;
  height: 14px;
  border: 1px solid var(--tv-divider);
  border-radius: 50%;
}

@media (hover: hover) {
  .card:hover img {
    transform: scale(1.03);
  }

  .card:hover .card__quick {
    opacity: 1;
    pointer-events: auto;
  }

  .card__quick button:hover {
    border-color: var(--tv-text);
    background: var(--tv-text);
    color: var(--tv-page);
  }

  .card:hover .card__second {
    opacity: 1;
  }

  .card:hover .card__line {
    transform: rotate(-1.5deg) translateY(-3px);
  }
}

/* A narrow card (the shop's two columns on a phone): a long line must leave the photo seen */
@container (max-width: 260px) {
  .card__line {
    left: 10px;
    bottom: 10px;
    max-width: calc(100% - 20px);
    font-size: 15px !important;
  }

  .card__sold,
  .card__new {
    top: 10px;
    left: 10px;
  }

  /* As in the design's shop cards: the price under the name */
  .card__row {
    flex-direction: column;
    gap: 2px;
  }
}

@media (max-width: 720px) {
  .card__row,
  .card__colours {
    padding-inline: 2px;
  }

  /* As in the design: the phone's cards don't show the sizes, so no quick add */
  .card__sizes,
  .card__quick {
    display: none;
  }

  .card__line {
    left: 14px;
    bottom: 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .card__quick,
  .card__quick button {
    transition: none;
  }
}
</style>
