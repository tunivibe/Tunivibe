<script setup lang="ts">
import type { PhotoDto, StoreHoodieColour } from '@tunivibe/schemas'

/** The chosen colour's photos (features/hoodie-page.md, "The photos"): the first across, then pairs. */
const props = defineProps<{ name: string; colour: StoreHoodieColour }>()
const { t, locale } = useI18n()

const colourName = computed(() => (locale.value === 'en' ? props.colour.nameEn : props.colour.nameFr).toLowerCase())
const srcset = (photo: PhotoDto) => `${photo.urls.small} 480w, ${photo.urls.medium} 960w, ${photo.urls.large} 1600w`
const alt = (index: number) => t('hoodie.photo', { name: props.name, colour: colourName.value, n: index + 1, total: props.colour.photos.length })
</script>

<template>
  <div class="hoodie-gallery" role="group" :aria-label="t('hoodie.photos')">
    <template v-if="colour.photos.length">
      <span v-for="(photo, index) in colour.photos" :key="photo.id" :class="['hoodie-gallery__photo', { 'hoodie-gallery__photo--first': index === 0 }]">
        <img
          :src="photo.urls.medium"
          :srcset="srcset(photo)"
          :sizes="index === 0 ? '(max-width: 880px) 100vw, 50vw' : '(max-width: 880px) 50vw, 25vw'"
          :width="photo.width"
          :height="photo.height"
          :alt="alt(index)"
          :loading="index === 0 ? 'eager' : 'lazy'"
          :fetchpriority="index === 0 ? 'high' : undefined"
        >
      </span>
    </template>
    <span v-else class="hoodie-gallery__photo hoodie-gallery__photo--first" />
  </div>
</template>

<style scoped>
/* From the design's Product-v2: one photo across, then two side by side, 4:5 */
.hoodie-gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  min-width: 0;
}

.hoodie-gallery__photo {
  position: relative;
  display: block;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  background: var(--tv-photo);
}

.hoodie-gallery__photo--first {
  grid-column: 1 / -1;
}

.hoodie-gallery__photo img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

@media (max-width: 720px) {
  .hoodie-gallery {
    gap: 8px;
  }
}
</style>
