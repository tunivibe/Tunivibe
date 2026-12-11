<script setup lang="ts">
import { TvIcon } from '@tunivibe/ui'

const { t } = useI18n()
const localePath = useLocalePath()
const { shop, help, legal } = useStoreLinks()
const { next } = useNextDrop()

// The giant logo rises letter by letter, once, when it comes into view (features/home.md)
const letters = [...'TUNIVIBE'].map((letter, index) => ({ letter, delay: [0, 60, 110, 150, 185, 215, 240, 260][index] }))
const big = useTemplateRef<HTMLElement>('big')
const held = ref(false)
onMounted(() => {
  const element = big.value
  if (!element || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
  if (element.getBoundingClientRect().top < window.innerHeight) return
  held.value = true
  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      held.value = false
      seen.disconnect()
    },
    { threshold: 0.18 },
  )
  seen.observe(element)
})
</script>

<template>
  <footer class="site-footer">
    <div class="site-footer__cols">
      <FooterNextDrop v-if="next" :next="next" />
      <p v-else class="site-footer__about">{{ t('footer.about') }}</p>

      <nav :aria-label="t('footer.shop')">
        <h2 class="site-footer__heading">{{ t('footer.shop') }}</h2>
        <ul class="site-footer__list">
          <li v-for="link in shop" :key="link.name">
            <NuxtLink class="site-footer__link" :to="localePath(link.name)">{{ t(link.label) }}</NuxtLink>
          </li>
        </ul>
      </nav>

      <nav :aria-label="t('footer.help')">
        <h2 class="site-footer__heading">{{ t('footer.help') }}</h2>
        <ul class="site-footer__list">
          <li v-for="link in help" :key="link.name">
            <NuxtLink class="site-footer__link" :to="localePath(link.name)">{{ t(link.label) }}</NuxtLink>
          </li>
        </ul>
      </nav>

      <div>
        <h2 class="site-footer__heading">{{ t('footer.contact') }}</h2>
        <ul class="site-footer__list">
          <li>
            <span class="site-footer__link">
              <TvIcon name="instagram" :size="22" />
              {{ t('footer.instagram') }}
            </span>
          </li>
          <li><span class="site-footer__link">{{ t('footer.email') }}</span></li>
          <li><span class="site-footer__link">{{ t('footer.phone') }}</span></li>
        </ul>
      </div>
    </div>

    <div class="site-footer__base">
      <span>{{ t('footer.copyright') }}</span>
      <nav class="site-footer__legal" :aria-label="t('footer.legal')">
        <NuxtLink v-for="link in legal" :key="link.name" :to="localePath(link.name)">{{ t(link.label) }}</NuxtLink>
      </nav>
    </div>

    <div ref="big" :class="['site-footer__big', { 'is-held': held }]" aria-hidden="true">
      <span><i v-for="(one, index) in letters" :key="index" :style="{ '--delay': `${one.delay}ms` }">{{ one.letter }}</i></span>
    </div>
  </footer>
</template>

<style scoped>
.site-footer {
  margin-top: auto;
  background: var(--tv-page);
  border-top: 1px solid var(--tv-divider);
}

.site-footer__cols,
.site-footer__base {
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding-left: var(--tv-gutter);
  padding-right: var(--tv-gutter);
}

.site-footer__cols {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 40px 32px;
  padding-top: 72px;
  padding-bottom: 56px;
}

/* The first column holds the about line, or the next drop with its date and button: it gets more room */
@media (min-width: 900px) {
  .site-footer__cols {
    grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr));
  }
}

.site-footer__about {
  max-width: 30ch;
  margin: 0;
  color: var(--tv-text-muted);
}

.site-footer__heading {
  margin: 0 0 12px;
  font-size: var(--tv-size-small);
  font-weight: 600;
  color: var(--tv-text-muted);
}

.site-footer__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.site-footer__link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}

a.site-footer__link:hover,
.site-footer__legal a:hover {
  text-decoration: underline;
  text-decoration-color: var(--tv-accent);
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

.site-footer__base {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px 32px;
  padding-top: 20px;
  padding-bottom: 28px;
  border-top: 1px solid var(--tv-divider);
  font-size: var(--tv-size-small);
  color: var(--tv-text-muted);
}

.site-footer__legal {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
}

.site-footer__legal a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  text-decoration: none;
}

.site-footer__big {
  container-type: inline-size;
  padding: 24px 0 32px;
  border-top: 1px solid var(--tv-divider);
}

.site-footer__big span {
  display: block;
  font-family: var(--tv-font-display);
  font-size: 27.5cqw;
  font-weight: 400;
  line-height: 1.1;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
}

.site-footer__big i {
  display: inline-block;
  font-style: normal;
  transition: transform 900ms var(--tv-ease) var(--delay);
}

.site-footer__big.is-held i {
  transform: translateY(112%);
}
</style>
