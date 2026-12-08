<script setup lang="ts">
import { TvIcon } from '@tunivibe/ui'

/** A status: always a word, with a mark next to it. Rings are for what isn't out or online yet. */
defineProps<{ mark: 'ring-text' | 'ring-info' | 'dot-success' | 'dot-warning' | 'dot-line' | 'cross' }>()
</script>

<template>
  <span class="status" :class="`status--${mark}`">
    <TvIcon v-if="mark === 'cross'" name="close" :size="14" />
    <span v-else class="status__dot" aria-hidden="true" />
    <slot />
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

.status--ring-text .status__dot {
  border: 2px solid var(--tv-text);
}

.status--ring-info .status__dot {
  border: 2px solid var(--tv-info);
}

.status--dot-success .status__dot {
  background: var(--tv-success);
}

.status--dot-warning .status__dot {
  background: var(--tv-warning);
}

.status--dot-line .status__dot {
  background: var(--tv-divider);
}

.status--cross {
  color: var(--tv-error);
}
</style>
