<script setup lang="ts">
import { TvIcon, TvLogo } from '@tunivibe/ui'
import { nextTick, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { usePlusOpen } from './plusPanel'
import { sections, storeUrl } from './sections'

const route = useRoute()
const open = usePlusOpen()
const plusButton = useTemplateRef<HTMLButtonElement>('plusButton')

/** The bottom bar shows the two daily sections; "Plus" lists every section. */
const barSections = sections.filter((section) => section.name === 'commandes' || section.name === 'hoodies')

async function closeAndFocusPlus() {
  open.value = false
  await nextTick()
  plusButton.value?.focus()
}

/** Choosing any link closes the panel, even the section you are already on. */
function closeOnLink(event: MouseEvent) {
  if ((event.target as Element | null)?.closest('a')) open.value = false
}

/** Escape closes the panel wherever the focus is. */
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') void closeAndFocusPlus()
}

watch(open, (isOpen) => {
  if (isOpen) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  open.value = false
})

watch(
  () => route.fullPath,
  () => {
    open.value = false
  },
)
</script>

<template>
  <div class="phone" @click="closeOnLink">
    <header class="phone__top">
      <RouterLink class="phone__logo" to="/commandes" aria-label="TUNIVIBE Admin, commandes">
        <TvLogo :size="28" />
        <span class="phone__admin">Admin</span>
      </RouterLink>
    </header>


    <nav class="phone__bar" data-test="bottom-bar" aria-label="Sections">
      <RouterLink
        v-for="section in barSections"
        :key="section.name"
        class="phone__tab"
        :to="section.path"
      >
        <TvIcon :name="section.icon" :size="20" />
        {{ section.label }}
      </RouterLink>
      <button
        ref="plusButton"
        class="phone__tab"
        type="button"
        aria-controls="plus-panel"
        :aria-expanded="open ? 'true' : 'false'"
        @click="open = !open"
      >
        <TvIcon :name="open ? 'close' : 'menu'" :size="20" />
        Plus
      </button>
    </nav>

    <nav
      v-show="open"
      id="plus-panel"
      class="phone__panel"
      aria-label="Toutes les sections"
    >
      <RouterLink
        v-for="section in sections"
        :key="section.name"
        class="phone__row"
        :to="section.path"
      >
        <TvIcon :name="section.icon" :size="20" />
        {{ section.label }}
      </RouterLink>
      <a class="phone__row" :href="storeUrl()" target="_blank" rel="noopener noreferrer">
        <TvIcon name="external" :size="20" />
        Voir la boutique
      </a>
    </nav>
  </div>
</template>

<style scoped>
/* The root sticks, not the bar: the bar's own parent is only as tall as the bar */
.phone {
  position: sticky;
  top: 0;
  z-index: 20;
}

.phone__top {
  display: flex;
  align-items: center;
  min-height: 60px;
  padding: 0 16px;
  background: var(--tv-page);
  border-bottom: 1px solid var(--tv-divider);
}

.phone__logo {
  display: flex;
  align-items: baseline;
  gap: 10px;
  color: inherit;
  text-decoration: none;
}

.phone__admin {
  font-size: 13px;
  font-weight: 600;
  color: var(--tv-text-muted);
}

.phone__bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  min-height: 64px;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--tv-page);
  border-top: 1px solid var(--tv-divider);
}

.phone__tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 64px;
  border: 0;
  background: none;
  color: var(--tv-text-muted);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.phone__tab[aria-current='page'],
.phone__tab[aria-expanded='true'] {
  color: var(--tv-text);
}

.phone__panel {
  position: fixed;
  top: 61px;
  left: 0;
  right: 0;
  bottom: 64px;
  z-index: 25;
  display: flex;
  flex-direction: column;
  padding: 8px 16px;
  background: var(--tv-page);
  overflow-y: auto;
}

.phone__row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  border-bottom: 1px solid var(--tv-divider);
  color: inherit;
  font-size: 18px;
  font-weight: 600;
  text-decoration: none;
}

.phone__row[aria-current='page'] {
  text-decoration: underline;
  text-decoration-color: var(--tv-accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}
</style>
