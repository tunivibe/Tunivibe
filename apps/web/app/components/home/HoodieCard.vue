<script setup lang="ts">
import { formatPrice, type PhotoDto, type StoreHoodie } from '@tunivibe/schemas'
import { TvTape } from '@tunivibe/ui'

/** A hoodie on sale in the drop row (features/home.md, "The drop"). The whole card opens its page. */
const props = defineProps<{ hoodie: StoreHoodie }>()
const { t, locale } = useI18n()
const hoodiePath = useHoodiePath()
const english = computed(() => locale.value === 'en')

const srcset = (photo: PhotoDto) => `${photo.urls.small} 480w, ${photo.urls.medium} 960w, ${photo.urls.large} 1600w`
const colours = computed(() =>
  t('home.colours', { names: props.hoodie.colours.map((colour) => (english.value ? colour.nameEn : colour.nameFr).toLowerCase()).join(', ') }),
)
</script>

<template>
  <NuxtLink class="card" :to="hoodiePath(hoodie.slug)">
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
      <TvTape v-if="hoodie.line" class="card__line" :text="hoodie.line" :size="24" />
    </span>
    <span class="card__row">
      <span class="card__name">{{ hoodie.name }}</span>
      <span class="card__price">{{ formatPrice(hoodie.priceMillimes, english ? 'en' : 'fr') }}</span>
    </span>
    <span class="card__colours" role="img" :aria-label="colours">
      <i v-for="colour in hoodie.colours" :key="colour.hex + colour.nameFr" :style="{ background: colour.hex }" />
    </span>
  </NuxtLink>
</template>

<style scoped>
/* From the preview's .card, with the brand's dark label (features/home.md) */
.card {
  display: block;
  color: inherit;
  text-decoration: none;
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

.card__sold {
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

  .card:hover .card__second {
    opacity: 1;
  }

  .card:hover .card__line {
    transform: rotate(-1.5deg) translateY(-3px);
  }
}

@media (max-width: 720px) {
  .card__row,
  .card__colours {
    padding-inline: 2px;
  }

  .card__line {
    left: 14px;
    bottom: 14px;
  }
}
</style>
