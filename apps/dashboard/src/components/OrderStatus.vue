<script setup lang="ts">
import type { OrderStatus } from '@tunivibe/schemas'
import { statusLabels } from '@/lib/orders'

/**
 * An order's status, always a mark and a word (the design's DESIGN.md): À confirmer is the only red chip;
 * En préparation a hollow dot, En route a full dot, Livrée a check, Retournée an arrow and Annulée a cross, grey.
 */
defineProps<{ status: OrderStatus }>()
</script>

<template>
  <span class="order-status" :class="`order-status--${status}`">
    <svg v-if="status === 'delivered'" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12.5 L9.5 18 L20 6.5" /></svg>
    <svg v-else-if="status === 'returned'" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6 L3 12 L9 18 M3 12 H21" /></svg>
    <svg v-else-if="status === 'cancelled'" aria-hidden="true" viewBox="0 0 24 24"><path d="M6 6 L18 18 M18 6 L6 18" /></svg>
    <span v-else-if="status !== 'toConfirm'" class="order-status__dot" aria-hidden="true" />
    {{ statusLabels[status] }}
  </span>
</template>

<style scoped>
.order-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.order-status svg {
  flex: none;
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: square;
}

.order-status__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border: 2px solid currentColor;
  border-radius: 50%;
  box-sizing: border-box;
}

.order-status--toConfirm {
  padding: 6px 10px;
  border-radius: var(--tv-radius);
  background: var(--tv-error);
  color: var(--tv-page);
}

.order-status--onItsWay .order-status__dot {
  background: currentColor;
}

.order-status--returned,
.order-status--cancelled {
  color: var(--tv-text-muted);
}
</style>
