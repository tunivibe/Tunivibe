<script setup lang="ts">
import { TvIcon } from '@tunivibe/ui'
import { useId, useTemplateRef } from 'vue'
import { useDialog } from './useDialog'

/** A panel on the right of the page; the whole screen on a phone. */
const props = defineProps<{ open: boolean; title: string }>()
const emit = defineEmits<{ close: [] }>()

const id = useId()
useDialog(useTemplateRef<HTMLDialogElement>('dialog'), () => props.open)
</script>

<template>
  <dialog ref="dialog" class="panel" :aria-labelledby="`${id}-title`" @cancel.prevent="emit('close')">
    <header class="panel__head">
      <h2 :id="`${id}-title`" class="panel__title">{{ title }}</h2>
      <button class="panel__close" type="button" aria-label="Fermer" @click="emit('close')">
        <TvIcon name="close" :size="20" />
      </button>
    </header>
    <div v-if="open" class="panel__body">
      <slot />
    </div>
  </dialog>
</template>

<style scoped>
.panel {
  width: min(440px, 100vw);
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0 0 0 auto;
  padding: 0;
  border: 0;
  border-left: 1px solid var(--tv-divider);
  background: var(--tv-page);
  color: var(--tv-text);
}

.panel::backdrop {
  background: color-mix(in srgb, var(--tv-text) 55%, transparent);
}

.panel__head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 12px 16px 24px;
  border-bottom: 1px solid var(--tv-divider);
  background: var(--tv-page);
}

.panel__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.3;
}

.panel__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}

.panel__body {
  padding: 20px 24px 32px;
}

@media (max-width: 900px) {
  .panel {
    width: 100vw;
    border-left: 0;
  }

  .panel__head {
    padding-left: 16px;
  }

  .panel__body {
    padding: 16px 16px 32px;
  }
}
</style>
