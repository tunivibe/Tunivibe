<script setup lang="ts">
import type { PhotoDto } from '@tunivibe/schemas'
import type { HomeMedia } from '~/home/media'

/**
 * Homme and Femme (features/home.md, "Homme / Femme"): a hoodie's photo on each side, or the
 * brand's own two photos. The side you point at takes more room; on a phone they are stacked.
 */
const props = defineProps<{ sides: { men: PhotoDto | null; women: PhotoDto | null }; media?: HomeMedia['sides'] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

interface Shown {
  src: string
  srcset?: string
  width: number
  height: number
  alt: string
}
const picture = (side: 'men' | 'women'): Shown | null => {
  const own = props.media?.[side]
  if (own) return { src: own.src, width: own.width, height: own.height, alt: own.alt[language.value] }
  const photo = props.sides[side]
  return photo
    ? { src: photo.urls.large, srcset: `${photo.urls.small} 480w, ${photo.urls.medium} 960w, ${photo.urls.large} 1600w`, width: photo.width, height: photo.height, alt: '' }
    : null
}
const both = computed(() => [
  { side: 'men' as const, page: 'homme', word: t('page.men'), see: t('home.sides.men'), picture: picture('men') },
  { side: 'women' as const, page: 'femme', word: t('page.women'), see: t('home.sides.women'), picture: picture('women') },
])
</script>

<template>
  <section class="sides" aria-labelledby="sides-title">
    <NuxtLink v-for="one in both" :key="one.side" :class="['sides__side', `sides__side--${one.side}`]" :to="localePath(one.page)">
      <img
        v-if="one.picture"
        :src="one.picture.src"
        :srcset="one.picture.srcset"
        sizes="(max-width: 720px) 100vw, 60vw"
        :width="one.picture.width"
        :height="one.picture.height"
        :alt="one.picture.alt"
        loading="lazy"
      >
      <span class="sides__words">
        <b>{{ one.word }}</b>
        <em>{{ one.see }}</em>
      </span>
    </NuxtLink>
    <h2 id="sides-title" class="sides__stick">
      <span>{{ t('home.sides.pick') }}</span>
    </h2>
  </section>
</template>

<style scoped>
/* From the preview's .camp, .side and .stick */
.sides {
  position: relative;
  height: min(100svh, 940px);
  min-height: 600px;
  overflow: hidden;
  background: var(--tv-night);
  color: var(--tv-on-action);
  /* The keyboard's focus outline in bone on this dark ground */
  --tv-focus: var(--tv-page);
}

.sides__side {
  position: absolute;
  inset: 0;
  color: inherit;
  text-decoration: none;
  background: var(--tv-text);
  transition: clip-path 700ms var(--tv-ease);
}

.sides__side--men {
  clip-path: inset(0 50% 0 0);
}

.sides__side--women {
  clip-path: inset(0 0 0 50%);
  background: var(--tv-night);
}

.sides__side img {
  position: absolute;
  top: 0;
  width: 60%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.05);
  transition: transform 1100ms var(--tv-ease);
}

.sides__side--men img {
  left: 0;
  object-position: 50% 34%;
}

.sides__side--women img {
  right: 0;
  object-position: 50% 26%;
}

.sides__side::after {
  content: '';
  position: absolute;
  inset: 40% 0 0;
  background: linear-gradient(180deg, rgb(30 22 20 / 0), rgb(30 22 20 / 0.82));
}

.sides__words {
  position: absolute;
  z-index: 1;
  bottom: 40px;
}

.sides__side--men .sides__words {
  left: max(32px, calc(50vw - 608px));
}

.sides__side--women .sides__words {
  right: max(32px, calc(50vw - 608px));
  text-align: right;
}

.sides__words b {
  display: block;
  font-family: var(--tv-font-display);
  font-size: clamp(56px, 8vw, 124px);
  font-weight: 400;
  line-height: 1;
}

.sides__words em {
  display: inline-block;
  margin-top: 18px;
  padding-bottom: 5px;
  font-style: normal;
  font-weight: 600;
  background: linear-gradient(var(--tv-page), var(--tv-page)) 0 100% / 100% 2px no-repeat;
  transition: background-size 320ms var(--tv-ease);
}

.sides__stick {
  position: absolute;
  z-index: 2;
  left: 50%;
  top: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 188px;
  height: 188px;
  margin: -94px 0 0 -94px;
  padding: 0 12px 6px;
  border-radius: 50%;
  background: var(--tv-action);
  font-family: var(--tv-font-display);
  font-size: 36px;
  font-weight: 400;
  line-height: 1.02;
  text-align: center;
  transform: rotate(-8deg);
  pointer-events: none;
  transition: transform 700ms var(--tv-ease);
}

@media (hover: hover) and (min-width: 721px) {
  .sides:has(.sides__side--men:hover) .sides__side--men {
    clip-path: inset(0 41% 0 0);
  }

  .sides:has(.sides__side--men:hover) .sides__side--women {
    clip-path: inset(0 0 0 59%);
  }

  .sides:has(.sides__side--men:hover) .sides__stick {
    transform: translateX(9vw) rotate(4deg);
  }

  .sides:has(.sides__side--women:hover) .sides__side--women {
    clip-path: inset(0 0 0 41%);
  }

  .sides:has(.sides__side--women:hover) .sides__side--men {
    clip-path: inset(0 59% 0 0);
  }

  .sides:has(.sides__side--women:hover) .sides__stick {
    transform: translateX(-9vw) rotate(-20deg);
  }

  .sides__side:hover img {
    transform: none;
  }

  .sides__side:hover em {
    background-size: 0 2px;
    background-position: 100% 100%;
  }
}

.sides__side:focus-visible {
  outline: 2px solid var(--tv-page);
  outline-offset: -6px;
}

@media (max-width: 720px) {
  .sides {
    height: auto;
    min-height: 0;
  }

  .sides__side {
    position: relative;
    display: block;
    height: 50svh;
    overflow: hidden;
    clip-path: none !important;
  }

  .sides__side img {
    width: 100%;
    transform: none;
  }

  .sides__side .sides__words {
    left: 16px;
    right: 16px;
    bottom: 24px;
    text-align: left;
  }

  .sides__side--women .sides__words {
    text-align: right;
  }

  .sides__words em {
    margin-top: 10px;
  }

  .sides__stick {
    left: auto;
    right: 20px;
    width: 132px;
    height: 132px;
    margin: -66px 0 0;
    padding: 0 8px 4px;
    font-size: 26px;
  }
}

@media (max-height: 540px) and (orientation: landscape) {
  .sides {
    min-height: 0;
  }
}
</style>
