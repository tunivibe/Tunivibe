<script setup lang="ts">
import type { StoreDrop, StoreHoodie } from '@tunivibe/schemas'

/**
 * The drop the store shows and its first four hoodies, or the latest hoodies when no drop is
 * shown (features/home.md, "The drop"). Photos open from the bottom once, as they come into view.
 */
const props = defineProps<{ drop: (StoreDrop & { hoodies: StoreHoodie[] }) | null; latest: StoreHoodie[] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()

const hoodies = computed(() => props.drop?.hoodies ?? props.latest)
const intro = computed(() => (props.drop ? (locale.value === 'en' && props.drop.introEn) || props.drop.introFr : ''))

const rail = useTemplateRef<HTMLElement>('rail')
const held = ref(false)
onMounted(() => {
  if (!rail.value || matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
  if (rail.value.getBoundingClientRect().top < window.innerHeight) return
  held.value = true
  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return
      held.value = false
      seen.disconnect()
    },
    { threshold: 0.18 },
  )
  seen.observe(rail.value)
})
</script>

<template>
  <section id="drop" class="drop" aria-labelledby="drop-title">
    <div class="drop__head">
      <div>
        <h2 id="drop-title" class="drop__title">{{ drop ? drop.name : t('home.newIn') }}</h2>
        <p v-if="intro" class="drop__intro">{{ intro }}</p>
      </div>
      <NuxtLink v-if="drop" class="drop__all" :to="localePath('nouveau-drop')">{{ t('home.wholeDrop') }}</NuxtLink>
    </div>
    <ul ref="rail" :class="['drop__rail', { 'is-held': held }]">
      <li v-for="(hoodie, index) in hoodies" :key="hoodie.slug" class="drop__item" :style="{ '--delay': `${[0, 90, 160, 210][index] ?? 0}ms` }">
        <HomeHoodieCard :hoodie="hoodie" />
      </li>
    </ul>
  </section>
</template>

<style scoped>
/* From the preview's .drop and .rail */
.drop {
  scroll-margin-top: calc(73px + 32px);
  padding-bottom: clamp(96px, 14vh, 152px);
}

.drop__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 32px;
  max-width: var(--tv-content-width);
  margin: 0 auto 40px;
  padding: 0 var(--tv-gutter);
}

.drop__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: var(--home-title);
  font-weight: 400;
  line-height: 1;
}

.drop__intro {
  margin: calc(var(--home-title) * 0.42) 0 0;
  font-family: var(--tv-font-hand);
  font-size: clamp(22px, 2vw, 28px);
  line-height: 1.25;
  color: var(--tv-text-muted);
}

.drop__all {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
  background: linear-gradient(currentColor, currentColor) 0 calc(50% + 14px) / 100% 2px no-repeat;
  transition: background-size 320ms var(--tv-ease);
}

.drop__rail {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.drop__item :deep(.card__photo) {
  transition: clip-path 1000ms cubic-bezier(0.77, 0, 0.175, 1) var(--delay);
}

.is-held .drop__item :deep(.card__photo) {
  clip-path: inset(100% 0 0);
}

@media (hover: hover) {
  .drop__all:hover {
    background-size: 0 2px;
    background-position: 100% calc(50% + 14px);
  }
}

@media (max-width: 720px) {
  .drop {
    scroll-margin-top: calc(61px + 24px);
  }

  .drop__head {
    display: block;
    margin-bottom: 24px;
  }

  .drop__all {
    margin-top: 8px;
  }

  .drop__rail {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: var(--tv-gutter);
    padding-inline: var(--tv-gutter);
    scrollbar-width: none;
  }

  .drop__rail::-webkit-scrollbar {
    display: none;
  }

  .drop__item {
    flex: 0 0 76vw;
    scroll-snap-align: start;
  }
}
</style>
