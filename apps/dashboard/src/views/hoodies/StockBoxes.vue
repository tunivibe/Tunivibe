<script setup lang="ts">
import type { ProductListItem } from '@tunivibe/schemas'
import { sizeLabel } from '@/lib/hoodies'

defineProps<{ stock: ProductListItem['stock'] }>()
</script>

<template>
  <ul v-if="stock.length" class="stock" aria-label="Stock par taille">
    <li v-for="entry in stock" :key="entry.size" class="stock__size" :class="`stock__size--${entry.state}`">
      {{ sizeLabel(entry.size) }} {{ entry.total }}
      <span v-if="entry.state !== 'ok'" class="visually-hidden">{{ entry.state === 'low' ? ', stock faible' : ', épuisé' }}</span>
    </li>
  </ul>
</template>

<style scoped>
.stock {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stock__size {
  min-width: 44px;
  padding: 5px 6px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
  font-size: 13px;
  line-height: 1.2;
  text-align: center;
  white-space: nowrap;
}

.stock__size--low {
  border-color: var(--tv-warning);
  color: var(--tv-warning);
  font-weight: 600;
}

.stock__size--out {
  border-color: var(--tv-error);
  color: var(--tv-error);
  text-decoration: line-through;
}
</style>
