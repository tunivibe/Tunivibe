<script setup lang="ts">
import { focusMainContent, TvIcon } from '@tunivibe/ui'

const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const route = useRoute()
const { main } = useStoreLinks()

const open = usePhoneMenuOpen()
const button = useTemplateRef<HTMLButtonElement>('button')

async function closeAndFocusButton() {
  open.value = false
  await nextTick()
  button.value?.focus()
}

/** Choosing any link closes the menu, even the page you are already on, and the focus goes to the page. */
async function closeOnLink(event: MouseEvent) {
  if (!(event.target as Element | null)?.closest('a')) return
  open.value = false
  await nextTick()
  focusMainContent()
}

/** Escape closes the menu wherever the focus is. */
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') void closeAndFocusButton()
}

/** The panel starts where the header ends, which the band above it may push down. */
const panelTop = ref<string>()

/** While open, Escape works anywhere and the page behind doesn't scroll. */
watch(open, (isOpen) => {
  const header = button.value?.closest('header')
  if (isOpen && header) {
    // Where the header ends once it is back: it may still be sliding in from above
    const sliding = new DOMMatrixReadOnly(getComputedStyle(header).transform).m42
    panelTop.value = `${header.getBoundingClientRect().bottom - sliding}px`
  }
  if (isOpen) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = isOpen ? 'hidden' : ''
})

watch(
  () => route.fullPath,
  () => {
    open.value = false
  },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.documentElement.style.overflow = ''
  open.value = false
})
</script>

<template>
  <div class="phone-menu">
    <button
      ref="button"
      class="phone-menu__button"
      type="button"
      aria-controls="phone-menu"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-label="open ? t('header.close') : t('header.menu')"
      @click="open = !open"
    >
      <TvIcon :name="open ? 'close' : 'menu'" />
    </button>

    <Transition name="phone-menu">
    <div v-show="open" id="phone-menu" class="phone-menu__panel" :style="{ top: panelTop }" @click="closeOnLink">
      <nav class="phone-menu__links" :aria-label="t('header.menu')">
        <NuxtLink v-for="link in main" :key="link.name" class="phone-menu__link" :to="localePath(link.name)">
          {{ t(link.label) }}
        </NuxtLink>
      </nav>
      <div class="phone-menu__foot">
        <span class="phone-menu__label">{{ t('header.language') }}</span>
        <div class="phone-menu__languages">
          <NuxtLink
            v-for="language in locales"
            :key="language.code"
            class="phone-menu__language"
            :to="switchLocalePath(language.code)"
            :hreflang="language.code"
            :lang="language.code"
            :aria-current="language.code === locale ? 'true' : undefined"
          >
            {{ language.name }}
          </NuxtLink>
        </div>
      </div>
    </div>
    </Transition>
  </div>
</template>

<style scoped>
.phone-menu__button {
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

.phone-menu__panel {
  position: fixed;
  top: var(--site-header-height, 73px);
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  padding: 8px 20px 28px;
  background: var(--tv-page);
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Fully open at rest: the curtain below animates from and to this shape (not from "none") */
  clip-path: inset(0);
}

/*
 * The menu unrolls from under the header, as a curtain (clip-path, so nothing is laid out again),
 * and rolls back up faster when it closes. Without motion it simply appears (tokens.css).
 */
.phone-menu-enter-active {
  transition: clip-path 260ms var(--tv-ease);
}

.phone-menu-leave-active {
  transition: clip-path 180ms var(--tv-ease);
}

.phone-menu-enter-from,
.phone-menu-leave-to {
  clip-path: inset(0 0 100% 0);
}

.phone-menu__links {
  display: flex;
  flex-direction: column;
}

.phone-menu__link {
  display: flex;
  align-items: center;
  min-height: 56px;
  border-bottom: 1px solid var(--tv-divider);
  color: inherit;
  font-size: 20px;
  font-weight: 600;
  line-height: 1.25;
  text-decoration: none;
}

.phone-menu__link[aria-current='page'] {
  text-decoration: underline;
  text-decoration-color: var(--tv-accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 8px;
}

.phone-menu__foot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: auto;
  padding-top: 28px;
}

.phone-menu__label {
  font-size: var(--tv-size-small);
  font-weight: 600;
  color: var(--tv-text-muted);
}

.phone-menu__languages {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.phone-menu__language {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0 16px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  color: inherit;
  font-weight: 600;
  text-decoration: none;
}

.phone-menu__language[aria-current='true'] {
  background: var(--tv-text);
  border-color: var(--tv-text);
  color: var(--tv-page);
}
</style>
