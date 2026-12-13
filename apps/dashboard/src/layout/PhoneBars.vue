<script setup lang="ts">
import { focusMainContent, TvIcon, TvLogo } from '@tunivibe/ui'
import { nextTick, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { beforeLosingWork } from '@/lib/unsavedWork'
import { useSessionStore } from '@/stores/session'
import { initials } from './initials'
import { usePlusOpen } from './plusPanel'
import { sections, storeUrl } from './sections'

const route = useRoute()
const router = useRouter()
const session = useSessionStore()

function signOut() {
  open.value = false
  return beforeLosingWork(async () => {
    await session.signOut()
    await router.push({ name: 'connexion' })
  })
}
const open = usePlusOpen()
const plusButton = useTemplateRef<HTMLButtonElement>('plusButton')

/** The bottom bar shows the two daily sections; "Plus" lists every section. */
const barSections = sections.filter((section) => section.name === 'commandes' || section.name === 'hoodies')

async function closeAndFocusPlus() {
  open.value = false
  await nextTick()
  plusButton.value?.focus()
}

/** Choosing any link closes the panel, even the section you are already on, and the focus goes to the page. */
async function closeOnLink(event: MouseEvent) {
  const link = (event.target as Element | null)?.closest('a')
  if (!link) return
  const fromPanel = open.value && link.closest('#plus-panel') !== null
  open.value = false
  if (fromPanel) {
    await nextTick()
    focusMainContent()
  }
}

/** Escape closes the panel wherever the focus is. */
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') void closeAndFocusPlus()
}

/** While open, Escape works anywhere and the page behind doesn't scroll. */
watch(open, (isOpen) => {
  if (isOpen) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = isOpen ? 'hidden' : ''
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = ''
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
  <div class="phone" :class="{ 'phone--open': open }" @click="closeOnLink">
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
        :aria-current="route.meta.section === section.name ? 'page' : undefined"
      >
        <TvIcon :name="section.icon" :size="24" />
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
        <TvIcon :name="open ? 'close' : 'more'" :size="24" />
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
        :aria-current="route.meta.section === section.name ? 'page' : undefined"
      >
        <TvIcon :name="section.icon" :size="24" />
        {{ section.label }}
      </RouterLink>
      <a class="phone__row" :href="storeUrl()" target="_blank" rel="noopener noreferrer">
        <TvIcon name="external" :size="24" />
        Voir la boutique
      </a>
      <template v-if="session.member">
        <button class="phone__row phone__sign-out" type="button" @click="signOut">
          <TvIcon name="sign-out" :size="24" />
          Se déconnecter
        </button>
        <div class="phone__me">
          <span class="phone__initials" aria-hidden="true">{{ initials(session.member.name) }}</span>
          <span class="phone__name">{{ session.member.name }}</span>
        </div>
      </template>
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
  position: relative;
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

/* The current tab, as in the design: the text colour and a short burgundy line on top */
.phone__tab[aria-current='page'],
.phone__tab[aria-expanded='true'] {
  color: var(--tv-text);
}

/* While "Plus" is open, only "Plus" is marked, as in the design */
.phone--open .phone__tab[aria-current='page'] {
  color: var(--tv-text-muted);
}

.phone:not(.phone--open) .phone__tab[aria-current='page']::before,
.phone__tab[aria-expanded='true']::before {
  content: '';
  position: absolute;
  top: -1px;
  left: 25%;
  right: 25%;
  height: 2px;
  background: var(--tv-accent);
}

.phone__panel {
  position: fixed;
  top: 60px;
  left: 0;
  right: 0;
  bottom: calc(64px + env(safe-area-inset-bottom));
  z-index: 25;
  display: flex;
  flex-direction: column;
  padding: 8px 16px;
  background: var(--tv-page);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.phone__me {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding-top: 20px;
}

.phone__initials {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--tv-radius);
  background: var(--tv-text);
  color: var(--tv-page);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.phone__name {
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.phone__row {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 60px;
  border-bottom: 1px solid var(--tv-divider);
  color: inherit;
  font-size: 18px;
  font-weight: 600;
  text-decoration: none;
}

.phone__sign-out {
  width: 100%;
  padding: 0;
  border-top: 0;
  border-right: 0;
  border-left: 0;
  background: none;
  font: inherit;
  font-size: 18px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

</style>
