<script setup lang="ts">
import type { Picture } from '~/home/media'
import { clamp, follow, mix } from '~/utils/scene'

/** Notre histoire, on the brand's photo when there is one (features/home.md). The photo settles while it comes in. */
defineProps<{ photo?: Picture }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

const root = useTemplateRef<HTMLElement>('root')
const image = useTemplateRef<HTMLImageElement>('image')
const at = { value: 0 }
useScene(root, ({ vh, stepMs }) => {
  if (!root.value || !image.value) return false
  const box = root.value.getBoundingClientRect()
  const aim = clamp((vh - box.top) / (vh + box.height))
  at.value = follow(at.value, aim, 9, stepMs)
  image.value.style.transform = `translate3d(0, ${mix(-5, 5, at.value)}%, 0) scale(${mix(1.3, 1.12, clamp(at.value * 2))})`
  return at.value !== aim
})
</script>

<template>
  <section id="story" ref="root" :class="['story', { 'story--photo': photo }]" aria-labelledby="story-title">
    <img v-if="photo" ref="image" class="story__photo" :src="photo.src" :width="photo.width" :height="photo.height" :alt="photo.alt[language]" loading="lazy" >
    <div class="story__in">
      <h2 id="story-title" class="story__title">{{ t('page.story') }}</h2>
      <p class="story__hand">{{ t('home.storyHand') }}</p>
      <p class="story__text">{{ t('home.storyText') }}</p>
      <NuxtLink class="story__link" :to="localePath('notre-histoire')">{{ t('home.readStory') }}</NuxtLink>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .story */
.story {
  position: relative;
  display: flex;
  align-items: flex-end;
  min-height: min(92svh, 820px);
  overflow: hidden;
  background: var(--tv-text);
  color: var(--tv-page);
  /* The keyboard's focus outline in bone on this dark ground */
  --tv-focus: var(--tv-page);
}

.story__photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.story--photo::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(30 22 20 / 0.92), rgb(30 22 20 / 0.74) 46%, rgb(30 22 20 / 0.04) 80%);
}

.story__in {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: 96px var(--tv-gutter) 72px;
}

.story__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: var(--home-title);
  font-weight: 400;
  line-height: 1;
}

.story__hand {
  margin: 18px 0 0;
  font-family: var(--tv-font-hand);
  font-size: clamp(24px, 2.2vw, 32px);
  line-height: 1.25;
  text-wrap: balance;
  color: var(--tv-photo);
}

.story__text {
  max-width: 44ch;
  margin: 20px 0 14px;
  font-size: var(--tv-size-lead);
}

.story__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
  background: linear-gradient(currentColor, currentColor) 0 calc(50% + 14px) / 100% 2px no-repeat;
  transition: background-size 320ms var(--tv-ease);
}

@media (hover: hover) {
  .story__link:hover {
    background-size: 0 2px;
    background-position: 100% calc(50% + 14px);
  }
}

@media (max-width: 720px) {
  .story {
    min-height: 86svh;
  }

  .story__photo {
    object-position: 52% 50%;
  }

  .story--photo::after {
    background: linear-gradient(180deg, rgb(30 22 20 / 0.1), rgb(30 22 20 / 0.9) 62%);
  }

  .story__in {
    padding-block: 45svh 40px;
  }
}
</style>
