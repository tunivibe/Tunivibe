<script setup lang="ts">
import type { ShownStatus } from '@tunivibe/schemas'
import { TvIcon } from '@tunivibe/ui'
import { statusLabels } from '@/lib/hoodies'

defineProps<{ status: ShownStatus }>()
</script>

<template>
  <span class="status" :class="`status--${status}`">
    <TvIcon v-if="status === 'soldOut'" name="close" :size="14" />
    <span v-else class="status__dot" aria-hidden="true" />
    {{ statusLabels[status] }}
  </span>
</template>

<style scoped>
.status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
}

.status__dot {
  flex: none;
  width: 10px;
  height: 10px;
  border-radius: 50%;
}

.status--live .status__dot {
  background: var(--tv-success);
}

.status--draft .status__dot {
  border: 2px solid var(--tv-text);
}

.status--soldOut {
  color: var(--tv-error);
}
</style>
