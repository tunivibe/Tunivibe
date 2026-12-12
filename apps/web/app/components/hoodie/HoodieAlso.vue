<script setup lang="ts">
import type { StoreShopHoodie } from '@tunivibe/schemas'
import { cardOf } from '~/utils/shop'

/** "Tu aimeras aussi" (features/hoodie-page.md): the shop's cards, each in its first colour with a piece left. */
const props = defineProps<{ hoodies: StoreShopHoodie[] }>()
const { t } = useI18n()
const hoodiePath = useHoodiePath()

const cards = computed(() =>
  props.hoodies.flatMap((hoodie) => {
    const left = (colour: StoreShopHoodie['colours'][number]) => colour.sizes.some((entry) => entry.inStock)
    const colour = hoodie.colours.find(left) ?? hoodie.colours[0]
    return colour ? [{ hoodie, colour, soldOut: !hoodie.colours.some(left) }] : []
  }),
)
</script>

<template>
  <section v-if="cards.length" class="hoodie-also" aria-labelledby="hoodie-also">
    <h2 id="hoodie-also" class="hoodie-also__title">{{ t('hoodie.alsoLike') }}</h2>
    <ul class="hoodie-also__grid">
      <li v-for="card in cards" :key="card.hoodie.slug">
        <HoodieCard
          :hoodie="cardOf(card)"
          :sizes="card.colour.sizes"
          :is-new="card.hoodie.isNew"
          :to="hoodiePath(card.hoodie.slug, card.colour.key)"
          :quick-add="{ colour: card.colour.key }"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* From the design's Product-v2, "You may also like" */
.hoodie-also {
  box-sizing: border-box;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: 0 var(--tv-gutter) var(--tv-section-space);
  container-type: inline-size;
}

.hoodie-also__title {
  margin: 0 0 32px;
  font-size: var(--tv-size-section);
  font-weight: 600;
  line-height: 1.1;
}

.hoodie-also__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

@container (min-width: 600px) {
  .hoodie-also__grid {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 40px 24px;
  }
}
</style>
