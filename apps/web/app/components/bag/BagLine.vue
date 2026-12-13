<script setup lang="ts">
import { formatPrice, type StoreBagLine } from '@tunivibe/schemas'
import { TvIcon } from '@tunivibe/ui'

/** A line of the bag (the design's Bag-panel): photo, name, price, line, colour and size, quantity, "Retirer". */
const props = defineProps<{ line: StoreBagLine; state: StoreBagLine['state'] }>()
const emit = defineEmits<{ quantity: [quantity: number] }>()
const { t, locale } = useI18n()
const hoodiePath = useHoodiePath()
const english = computed(() => locale.value === 'en')
const shown = computed(() => (props.line.state === 'gone' ? null : props.line))
</script>

<template>
  <li class="bag-line">
    <template v-if="shown">
      <NuxtLink class="bag-line__photo" :to="hoodiePath(shown.slug, shown.colour.key)" tabindex="-1" aria-hidden="true">
        <img v-if="shown.photo" :src="shown.photo.urls.small" :width="shown.photo.width" :height="shown.photo.height" alt="" loading="lazy">
      </NuxtLink>
      <div class="bag-line__body">
        <div class="bag-line__top">
          <NuxtLink class="bag-line__name" :to="hoodiePath(shown.slug, shown.colour.key)">{{ shown.name }}</NuxtLink>
          <span class="bag-line__price">{{ formatPrice(shown.priceMillimes * shown.quantity, english ? 'en' : 'fr') }}</span>
        </div>
        <p v-if="shown.line" class="bag-line__line" lang="fr">{{ shown.line }}</p>
        <p class="bag-line__what">{{ t('hoodie.bar', { colour: english ? shown.colour.nameEn : shown.colour.nameFr, size: shown.size.toUpperCase() }) }}</p>
        <p v-if="state === 'notHeld'" class="bag-line__state">{{ t('bag.notHeld') }}</p>
        <p v-else-if="state === 'unavailable'" class="bag-line__state bag-line__state--out">{{ t('bag.unavailable') }}</p>
        <div class="bag-line__bottom">
          <div v-if="state !== 'unavailable'" class="bag-line__quantity" role="group" :aria-label="t('bag.quantity', { name: shown.name })">
            <button type="button" :aria-label="t('bag.less')" :disabled="shown.quantity <= 1" @click="emit('quantity', shown.quantity - 1)">−</button>
            <output aria-live="polite">{{ shown.quantity }}</output>
            <button type="button" :aria-label="t('bag.more')" :disabled="shown.quantity >= shown.max" @click="emit('quantity', shown.quantity + 1)">+</button>
          </div>
          <button class="bag-line__remove" type="button" @click="emit('quantity', 0)"><TvIcon name="trash" :size="18" />{{ t('bag.remove') }}</button>
        </div>
      </div>
    </template>
    <template v-else>
      <span class="bag-line__photo" />
      <div class="bag-line__body">
        <p class="bag-line__state bag-line__state--out">{{ t('bag.gone') }}</p>
        <div class="bag-line__bottom">
          <button class="bag-line__remove" type="button" @click="emit('quantity', 0)"><TvIcon name="trash" :size="18" />{{ t('bag.remove') }}</button>
        </div>
      </div>
    </template>
  </li>
</template>

<style scoped>
/* From the design's Bag-panel .it */
.bag-line {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 16px;
  padding: 20px 0;
  border-bottom: 1px solid var(--tv-divider);
}

.bag-line__photo {
  display: block;
  aspect-ratio: 3 / 4;
  overflow: hidden;
  background: var(--tv-photo);
}

.bag-line__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.bag-line__top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.bag-line__name {
  color: inherit;
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.bag-line__price {
  white-space: nowrap;
}

.bag-line__line {
  margin: 2px 0 0;
  color: var(--tv-text-muted);
  font-family: var(--tv-font-hand);
  font-size: 20px;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.bag-line__what,
.bag-line__state {
  margin: 2px 0 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.bag-line__state--out {
  color: var(--tv-error);
  font-weight: 600;
}

.bag-line__bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.bag-line__quantity {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--tv-text-muted);
  border-radius: var(--tv-radius);
}

.bag-line__quantity button {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--tv-text);
  font: inherit;
  font-size: 18px;
  cursor: pointer;
  transition: background-color var(--tv-dur-hover) var(--tv-ease);
}

.bag-line__quantity button:disabled {
  color: var(--tv-divider);
  cursor: not-allowed;
}

.bag-line__quantity output {
  min-width: 32px;
  font-weight: 600;
  text-align: center;
}

.bag-line__remove {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  margin-left: auto;
  padding: 0 12px;
  border: 1px solid var(--tv-text-muted);
  border-radius: var(--tv-radius);
  background: none;
  color: inherit;
  font: inherit;
  font-size: var(--tv-size-small);
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--tv-dur-hover) var(--tv-ease);
}

@media (hover: hover) and (pointer: fine) {
  .bag-line__remove:hover {
    background: color-mix(in srgb, var(--tv-text) 6%, transparent);
  }
}

@media (hover: hover) {
  .bag-line__quantity button:not(:disabled):hover {
    background: color-mix(in srgb, var(--tv-text) 6%, transparent);
  }
}
</style>
