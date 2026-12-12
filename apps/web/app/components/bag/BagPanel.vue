<script setup lang="ts">
import { TvIcon } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'

/**
 * The bag's panel (features/bag.md): a modal dialog from the right on a computer, full screen on
 * a phone. The focus stays inside, Escape and a click outside close it, and the focus goes back.
 */
const { t } = useI18n()
const store = useBag()
const dialog = useTemplateRef<HTMLDialogElement>('dialog')

watch(
  () => store.open,
  async (open) => {
    await nextTick()
    if (open && !dialog.value?.open) dialog.value?.showModal()
    if (!open && dialog.value?.open) dialog.value.close()
  },
)
// A line's link opens its hoodie: the panel closes over the new page (the focus stays with the page)
const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    if (store.open) store.closePanel(false)
  },
)
// Outside the dialog's box: its backdrop
function onClick(event: MouseEvent) {
  if (event.target === dialog.value) store.closePanel()
}
// Another tab may have changed the bag
function onVisible() {
  if (document.visibilityState === 'visible') void store.load()
}
onMounted(() => {
  void store.load()
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))
</script>

<template>
  <dialog
    ref="dialog"
    class="bag-panel"
    aria-labelledby="bag-panel-title"
    @keydown.esc.prevent="store.closePanel()"
    @cancel.prevent="store.closePanel()"
    @click="onClick"
  >
    <div v-if="store.open" class="bag-panel__box">
      <div class="bag-panel__head">
        <h2 id="bag-panel-title" class="bag-panel__title">
          {{ t('bag.title') }}
          <span v-if="store.count" class="bag-panel__count">{{ t('bag.pieces', { n: store.count }, store.count) }}</span>
        </h2>
        <button class="bag-panel__close" type="button" :aria-label="t('bag.close')" @click="store.closePanel()">
          <TvIcon name="close" />
        </button>
      </div>
      <BagContents in-panel @close="store.closePanel()" />
    </div>
  </dialog>
</template>

<style scoped>
/* From the design's Bag-panel (computer) and Bag-phone */
.bag-panel {
  box-sizing: border-box;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--tv-page);
  color: var(--tv-text);
}

.bag-panel[open] {
  display: flex;
}

.bag-panel::backdrop {
  background: color-mix(in srgb, var(--tv-black) 50%, transparent);
}

.bag-panel__box {
  display: flex;
  flex: 1;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 0;
  padding: 0 var(--tv-gutter) calc(24px + env(safe-area-inset-bottom));
}

.bag-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 0 calc(-1 * var(--tv-gutter));
  padding: 12px 8px 12px var(--tv-gutter);
  border-bottom: 1px solid var(--tv-divider);
}

.bag-panel__title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.bag-panel__count {
  color: var(--tv-text-muted);
  font-size: 16px;
  font-weight: 400;
  letter-spacing: 0;
}

.bag-panel__close {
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

@media (min-width: 880px) {
  .bag-panel {
    width: 520px;
    margin-left: auto;
    animation: bag-panel-in var(--tv-dur-enter) var(--tv-ease);
  }

  .bag-panel__box {
    padding-inline: 32px;
  }

  .bag-panel__head {
    margin-inline: -32px;
    padding-left: 32px;
  }
}

@keyframes bag-panel-in {
  from {
    transform: translateX(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .bag-panel {
    animation: none;
  }
}
</style>

<style>
/* The page behind the open panel doesn't scroll */
html:has(dialog.bag-panel[open]) {
  overflow: hidden;
}
</style>
