<script setup lang="ts">
import { ref, watch } from 'vue'
import TvTape from './TvTape.vue'

const props = withDefaults(
  defineProps<{ name: string; price: string; line?: string | null; photo?: string | null; alt?: string }>(),
  { line: null, photo: null, alt: '' },
)

// A file that can't be loaded leaves the empty frame rather than a broken image
const failed = ref(false)
watch(
  () => props.photo,
  () => {
    failed.value = false
  },
)
</script>

<template>
  <div class="tv-card">
    <div class="tv-card__frame">
      <img v-if="photo && !failed" class="tv-card__photo" :src="photo" :alt="alt" @error="failed = true" />
    </div>
    <TvTape v-if="line" class="tv-card__line" :text="line" :size="22" />
    <p class="tv-card__name">{{ name }}</p>
    <p class="tv-card__price">{{ price }}</p>
  </div>
</template>

<style scoped>
.tv-card__frame {
  aspect-ratio: 3 / 4;
  margin-bottom: 14px;
  overflow: hidden;
  background: var(--tv-photo);
}

.tv-card__photo {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tv-card__line {
  margin-bottom: 10px;
}

.tv-card__name,
.tv-card__price {
  margin: 0;
  overflow-wrap: anywhere;
}

.tv-card__name {
  font-weight: 600;
}

.tv-card__price {
  color: var(--tv-text-muted);
}
</style>
