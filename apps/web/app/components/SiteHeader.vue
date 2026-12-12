<script setup lang="ts">
import { TvIcon, TvLogo } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'

const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const switchLocalePath = useSwitchLocalePath()
const { main } = useStoreLinks()
const away = useHeaderAway()
// Clear over the home page's first screen, unless the phone menu is open
// Known from the address, so the server and the browser draw the same header
const route = useRoute()
const over = useState<boolean>('header-over', () => String(route.name ?? '').startsWith('index'))
const menuOpen = usePhoneMenuOpen()
// The bag's count is known in the browser only: 0 on the server and while the page hydrates
const bag = useBag()
const bagLabel = computed(() => (bag.count ? t('bag.header', { n: bag.count }, bag.count) : t('header.bag')))
</script>

<template>
  <header :class="['site-header', { 'is-away': away, 'is-over': over && !menuOpen }]">
    <div class="site-header__in">
      <PhoneMenu class="site-header__phone" />

      <NuxtLink class="site-header__logo" :to="localePath('index')" :aria-label="t('header.home')">
        <TvLogo :size="32" class="site-header__logo-text" />
      </NuxtLink>

      <nav class="site-header__nav" :aria-label="t('header.mainMenu')">
        <NuxtLink v-for="link in main" :key="link.name" class="site-header__link" :to="localePath(link.name)">
          {{ t(link.label) }}
        </NuxtLink>
      </nav>

      <div class="site-header__tools">
        <nav class="site-header__languages" :aria-label="t('header.language')">
          <NuxtLink
            v-for="language in locales"
            :key="language.code"
            class="site-header__language"
            :to="switchLocalePath(language.code)"
            :hreflang="language.code"
            :lang="language.code"
            :aria-label="language.name"
            :aria-current="language.code === locale ? 'true' : undefined"
          >
            {{ language.code.toUpperCase() }}
          </NuxtLink>
        </nav>
        <!-- Without JavaScript, the bag's page; with it, the bag's panel. A link of its own (custom): the router's
             link would go to the page before this click could stop it -->
        <NuxtLink v-slot="{ href }" :to="localePath('sac')" custom>
          <a
            :href="href ?? undefined"
            class="site-header__icon site-header__bag"
            :aria-label="bagLabel"
            @click.prevent="bag.openPanel($event.currentTarget as HTMLElement)"
          >
            <TvIcon name="bag" />
            <span v-if="bag.count" class="site-header__count" aria-hidden="true">{{ bag.count }}</span>
          </a>
        </NuxtLink>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header__bag {
  position: relative;
}

/* The pieces in the bag: a small burgundy count on the icon */
.site-header__count {
  position: absolute;
  top: 4px;
  right: 2px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  box-sizing: border-box;
  border-radius: 9px;
  background: var(--tv-action);
  color: var(--tv-on-action);
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}

.site-header {
  --site-header-height: 73px;
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--tv-page);
  border-bottom: 1px solid var(--tv-divider);
  transition:
    transform 360ms var(--tv-ease),
    background-color 240ms var(--tv-ease),
    color 240ms var(--tv-ease),
    border-color 240ms var(--tv-ease);
}

.site-header.is-over {
  background: transparent;
  border-bottom-color: transparent;
  color: var(--tv-on-action);
  --tv-focus: var(--tv-page);
}

/* Over the first screen the languages are bone too, the other one a little softer */
.site-header.is-over .site-header__language {
  color: inherit;
  opacity: 0.8;
}

.site-header.is-over .site-header__language[aria-current='true'] {
  opacity: 1;
}

/* On the way down the header steps aside, unless something in it has the focus (features/home.md) */
.site-header.is-away:not(:focus-within) {
  transform: translateY(-102%);
}

@media (prefers-reduced-motion: reduce) {
  .site-header {
    transition: none;
  }
}

.site-header__in {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px 32px;
  max-width: var(--tv-content-width);
  min-height: 72px;
  margin: 0 auto;
  padding: 0 var(--tv-gutter);
}

.site-header__phone {
  display: none;
  grid-column: 1;
  grid-row: 1;
  justify-self: start;
}

.site-header__logo {
  grid-column: 2;
  grid-row: 1;
  display: flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}

.site-header__nav {
  grid-column: 1;
  grid-row: 1;
  justify-self: start;
  display: flex;
  align-items: center;
  gap: 4px 32px;
}

.site-header__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  white-space: nowrap;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 2px;
  text-underline-offset: 8px;
  transition: text-decoration-color var(--tv-dur-hover) var(--tv-ease);
}

.site-header__link:hover {
  text-decoration-color: var(--tv-divider);
}

.site-header__link[aria-current='page'] {
  text-decoration-color: var(--tv-accent);
}

.site-header__tools {
  grid-column: 3;
  grid-row: 1;
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 4px;
}

.site-header__languages {
  display: flex;
  margin-right: 8px;
}

.site-header__language {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
  font-weight: 600;
  text-decoration: none;
}

.site-header__language[aria-current='true'] {
  color: var(--tv-text);
}

.site-header__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  color: inherit;
}

/* Below 1080px wide the header switches to its phone layout: the French links need the room. */
@media (max-width: 1080px) {
  .site-header__phone {
    display: block;
  }

  .site-header__nav,
  .site-header__languages {
    display: none;
  }
}

@media (max-width: 560px) {
  .site-header {
    --site-header-height: 61px;
  }

  .site-header__in {
    gap: 8px 12px;
    min-height: 60px;
  }

  /* The logo sets its size inline; on small phones the design uses 28px */
  .site-header__logo-text {
    font-size: 28px !important;
  }
}
</style>

<style>
/* On the home page the first screen runs under the header, which is clear over it. Global: a scoped
   :global() would apply to the body itself */
body.is-home .site-header {
  margin-bottom: calc(var(--site-header-height) * -1);
}
</style>
