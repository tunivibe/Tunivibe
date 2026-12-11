<script setup lang="ts">
import type { Picture } from '~/home/media'
import { clamp, follow, pinnedProgress } from '~/utils/scene'

/**
 * "Vu dans la rue": customers' photos, with their agreement (features/home.md). Shown from four
 * photos, at most eight. On a computer the section is pinned while the strip travels sideways,
 * so every photo is seen; on a phone it is a row to swipe. The photos aren't links.
 */
const props = defineProps<{ photos?: Picture[] }>()
const { t, locale } = useI18n()
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))
const shown = computed(() => (props.photos && props.photos.length >= 4 ? props.photos.slice(0, 8) : []))
// Each photo's place in the strip: full height, lower or higher, as in the preview
const placeOf = (index: number) => ['', 'is-low', 'is-up'][index % 3]
const account = computed(() => t('footer.instagram'))

const root = useTemplateRef<HTMLElement>('root')
const strip = useTemplateRef<HTMLElement>('strip')
const at = { value: 0 }
useScene(root, ({ stepMs }) => {
  const section = root.value
  const row = strip.value
  if (!section || !row) return false
  const frames = [...row.querySelectorAll<HTMLElement>('img')]
  if (window.innerWidth <= 720) {
    row.style.transform = ''
    frames.forEach((frame) => (frame.style.transform = ''))
    return false
  }
  const stage = section.firstElementChild as HTMLElement
  const aim = pinnedProgress(section.getBoundingClientRect().top, section.offsetHeight, stage.offsetHeight)
  at.value = follow(at.value, aim, 8, stepMs)
  const go = clamp((at.value - 0.04) / 0.92)
  const way = row.offsetWidth - window.innerWidth
  row.style.transform = `translate3d(${-way * go}px, 0, 0)`
  frames.forEach((frame) => {
    const on = ((frame.parentElement?.offsetLeft ?? 0) - way * go) / window.innerWidth
    frame.style.transform = `translate3d(${clamp(on * 2 - 0.6, -1, 1) * -7}%, 0, 0)`
  })
  return at.value !== aim
})
</script>

<template>
  <section v-if="shown.length" id="rue" ref="root" class="street" aria-labelledby="street-title">
    <div class="street__stage">
      <div class="street__head">
        <div>
          <h2 id="street-title" class="street__title">{{ t('home.street.title') }}</h2>
          <p class="street__hand">{{ t('home.street.hand') }}</p>
        </div>
        <span class="street__account">{{ account }}</span>
      </div>
      <div class="street__scroll">
        <ul ref="strip" class="street__strip">
          <li v-for="(photo, index) in shown" :key="photo.src" :class="placeOf(index)" :style="{ aspectRatio: `${photo.width} / ${photo.height}` }">
            <img :src="photo.src" :width="photo.width" :height="photo.height" :alt="photo.alt[language]" loading="lazy" >
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .rue and .strip */
.street__stage {
  padding-block: clamp(96px, 15vh, 160px);
  overflow: hidden;
}

@media (min-width: 721px) and (prefers-reduced-motion: no-preference) {
  .street {
    height: 220svh;
  }

  .street__stage {
    position: sticky;
    top: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    height: calc(100svh + var(--low, 0px));
    padding-block: 24px;
  }
}

.street__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px 32px;
  width: 100%;
  max-width: var(--tv-content-width);
  margin: 0 auto clamp(28px, 5vh, 56px);
  padding: 0 var(--tv-gutter);
}

.street__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: var(--home-title);
  font-weight: 400;
  line-height: 1;
}

.street__hand {
  margin: clamp(16px, 2vw, 28px) 0 0;
  font-family: var(--tv-font-hand);
  font-size: clamp(22px, 2vw, 28px);
  line-height: 1.25;
  color: var(--tv-text-muted);
}

.street__account {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 600;
}

.street__strip {
  display: flex;
  align-items: flex-start;
  gap: clamp(12px, 1.7vw, 24px);
  width: max-content;
  margin: 0;
  padding: 0 max(32px, calc(50vw - 608px));
  list-style: none;
  --h: min(58svh, 640px);
}

.street__strip li {
  position: relative;
  flex: none;
  height: var(--h);
  overflow: hidden;
  background: var(--tv-photo);
}

.street__strip li.is-low {
  height: calc(var(--h) * 0.68);
  margin-top: calc(var(--h) * 0.32);
}

.street__strip li.is-up {
  height: calc(var(--h) * 0.74);
}

.street__strip img {
  position: absolute;
  top: 0;
  left: -9%;
  width: 118%;
  height: 100%;
  object-fit: cover;
}

@media (max-width: 720px), (prefers-reduced-motion: reduce) {
  .street__scroll {
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding-inline: var(--tv-gutter);
    scrollbar-width: none;
  }

  .street__scroll::-webkit-scrollbar {
    display: none;
  }

  .street__strip li {
    scroll-snap-align: start;
  }
}

@media (max-width: 720px) {
  .street__head {
    display: block;
  }

  .street__strip {
    padding-inline: var(--tv-gutter);
    --h: min(58svh, 440px);
  }

  .street__strip img {
    left: 0;
    width: 100%;
  }
}
</style>
