<script setup lang="ts">
import { TvButton } from '@tunivibe/ui'
import { useId, useTemplateRef } from 'vue'
import { useDialog } from './useDialog'

/** A question before something that can't be undone, or that loses work. */
const props = defineProps<{ open: boolean; title: string; text?: string; confirm: string; cancel?: string }>()
const emit = defineEmits<{ confirm: []; cancel: [] }>()

const id = useId()
useDialog(useTemplateRef<HTMLDialogElement>('dialog'), () => props.open)
</script>

<template>
  <dialog ref="dialog" class="confirm" :aria-labelledby="`${id}-title`" @cancel.prevent="emit('cancel')">
    <h2 :id="`${id}-title`" class="confirm__title">{{ title }}</h2>
    <p v-if="text" class="confirm__text">{{ text }}</p>
    <div class="confirm__buttons">
      <TvButton variant="secondary" size="md" @click="emit('cancel')">{{ cancel ?? 'Annuler' }}</TvButton>
      <TvButton size="md" @click="emit('confirm')">{{ confirm }}</TvButton>
    </div>
  </dialog>
</template>

<style scoped>
.confirm {
  width: min(440px, calc(100vw - 32px));
  padding: 24px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
}

.confirm::backdrop {
  background: color-mix(in srgb, var(--tv-text) 55%, transparent);
}

.confirm__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.confirm__text {
  margin: 8px 0 0;
  color: var(--tv-text-muted);
}

.confirm__buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 24px;
}
</style>
