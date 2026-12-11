<script setup lang="ts">
import type { HomeMedia } from '~/home/media'
import { inSentence } from '~/utils/drop-name'
import { clamp, follow, mix, pinnedProgress, smooth } from '~/utils/scene'

/**
 * The film (features/home.md, "The film"): seen through the burgundy disk between "Le" and
 * "film"; while the page goes by, the disk opens on the whole screen, then the cinema bars,
 * the subtitle and the controls appear. It loads only when near, plays muted and in a loop
 * only while on screen, and stays paused once the visitor pauses it.
 */
const props = defineProps<{ film?: HomeMedia['film']; shownName: string | null }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

const paused = ref(false)
const muted = ref(true)
const wide = ref(false)
let stopped = false
let still = false

const root = useTemplateRef<HTMLElement>('root')
const stage = useTemplateRef<HTMLElement>('stage')
const view = useTemplateRef<HTMLElement>('view')
const video = useTemplateRef<HTMLVideoElement>('video')
const ring = useTemplateRef<HTMLElement>('ring')
const lead = useTemplateRef<HTMLElement>('lead')
const tail = useTemplateRef<HTMLElement>('tail')

function play() {
  const element = video.value
  if (!element || !props.film) return
  if (!element.getAttribute('src')) loadCut()
  const started = element.play?.()
  if (started) started.catch(() => (paused.value = true))
}

function toggle() {
  if (paused.value) {
    stopped = false
    paused.value = false
    play()
  } else {
    stopped = true
    paused.value = true
    video.value?.pause?.()
  }
}

function toggleSound() {
  muted.value = !muted.value
  if (video.value) video.value.muted = muted.value
}

let upright: MediaQueryList | undefined
/** The upright cut on a screen taller than wide, the wide one otherwise. */
function loadCut() {
  const element = video.value
  if (!element || !props.film || !upright) return
  const cut = upright.matches ? props.film.upright : props.film.wide
  if (element.getAttribute('src') === cut.src) return
  element.poster = cut.poster
  element.src = cut.src
}

onMounted(() => {
  const element = video.value
  if (!element || !stage.value) return
  element.muted = true
  upright = matchMedia('(max-aspect-ratio: 1/1)')
  upright.addEventListener('change', loadCut)
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
  still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still || saveData) {
    stopped = true
    paused.value = true
  }
  if (still) wide.value = true
  // Loaded when within a screen, playing only while on it
  const near = new IntersectionObserver(([entry]) => entry?.isIntersecting && loadCut(), { rootMargin: '100% 0px' })
  const onScreen = new IntersectionObserver(([entry]) => {
    if (entry?.isIntersecting && !stopped) play()
    else element.pause?.()
  }, { rootMargin: '10% 0px' })
  near.observe(stage.value)
  onScreen.observe(stage.value)
  onBeforeUnmount(() => {
    near.disconnect()
    onScreen.disconnect()
    upright?.removeEventListener('change', loadCut)
  })
})

// ——— The disk opens, pushing the words away, and the film grows with it
const at = { value: 0 }
useScene(root, ({ vh, stepMs }) => {
  const section = root.value
  const pinned = stage.value
  if (!section || !pinned || !view.value || !video.value || !ring.value || !lead.value || !tail.value) return false
  const top = section.getBoundingClientRect().top
  const aim = pinnedProgress(top, section.offsetHeight, pinned.offsetHeight)
  const come = smooth(clamp(1.15 - top / vh))
  at.value = follow(at.value, aim, 10, stepMs)
  const go = clamp((at.value - 0.04) / 0.54)
  const k = go * go * go * 0.6 + smooth(go) * 0.4
  const half = ring.value.offsetWidth / 2
  const r0 = half * mix(0.3, 1, come)
  const end = Math.hypot(window.innerWidth, vh) / 2 + 4
  const out = mix(r0, end, k) * mix(1, 1.04, go)
  const push = out - r0
  const r = mix(r0 * 0.92, end, k)
  const width = video.value.offsetWidth
  const height = video.value.offsetHeight
  const scale = Math.max(mix((r0 * 2.1) / height, 1, k), Math.min(r * 2.06, vh) / height, Math.min(r * 2.06, window.innerWidth) / width)
  const tall = window.innerWidth < window.innerHeight
  view.value.style.clipPath = `circle(${r}px at 50% 50%)`
  video.value.style.transform = `translate(-50%, -50%) scale(${scale})`
  ring.value.style.transform = `scale(${out / half})`
  lead.value.style.transform = tall ? `translateY(${-push}px)` : `translateX(${-push}px)`
  tail.value.style.transform = tall ? `translateY(${push}px)` : `translateX(${push}px)`
  wide.value = at.value > 0.54
  return at.value !== aim
})
</script>

<template>
  <section v-if="film" id="film" ref="root" :class="['film', { 'is-wide': wide, 'is-off': paused }]" aria-labelledby="film-title">
    <div ref="stage" class="film__stage">
      <h2 id="film-title" class="film__title">
        <span ref="lead">{{ t('home.film.lead') }}</span>
        {{ ' ' }}
        <span ref="tail">{{ t('home.film.tail') }}</span>
      </h2>
      <div ref="ring" class="film__ring" aria-hidden="true" />
      <div ref="view" class="film__view">
        <video
          ref="video"
          :poster="film.wide.poster"
          :data-wide="film.wide.src"
          :data-upright="film.upright.src"
          muted
          loop
          playsinline
          preload="none"
          :aria-label="t('home.film.label')"
        />
      </div>
      <div class="film__bar film__bar--top" />
      <div class="film__bar film__bar--bottom" />
      <p class="film__subtitle">
        {{ film.subtitle[language] }}
        <span>{{ film.speaker[language] }}</span>
      </p>
      <div class="film__controls">
        <div class="film__controls-in">
          <NuxtLink v-if="shownName" class="film__link" :to="localePath('nouveau-drop')">{{ t('home.seeDrop', { name: inSentence(shownName) }) }}</NuxtLink>
          <span v-else />
          <span class="film__buttons">
            <button v-if="film.sound" class="film__sound" type="button" :aria-pressed="muted ? 'false' : 'true'" @click="toggleSound">{{ t('home.film.sound') }}</button>
            <button class="film__pause" type="button" @click="toggle">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path v-if="paused" d="M8 5.5L18.5 12 8 18.5Z" />
                <path v-else d="M8.5 5.5V18.5M15.5 5.5V18.5" />
              </svg>
              <span>{{ paused ? t('home.film.play') : t('home.film.pause') }}</span>
            </button>
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .film (docs/plans/2026-12-11-home-preview.html) */
.film {
  position: relative;
  height: 260svh;
  background: var(--tv-page);
  --r0: min(15vw, 25svh);
  --bar: 11svh;
}

.film__stage {
  position: sticky;
  top: 0;
  height: calc(100svh + var(--low, 0px));
  overflow: hidden;
}

.film__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-weight: 400;
}

.film__title span {
  position: absolute;
  top: 50%;
  margin-top: -0.52em;
  font-size: min(13vw, 32svh);
  line-height: 1;
  white-space: nowrap;
}

.film__title span:first-child {
  right: calc(50% + var(--r0) + 2.6vw);
}

.film__title span:last-child {
  left: calc(50% + var(--r0) + 2.6vw);
}

.film__ring {
  position: absolute;
  left: 50%;
  top: 50%;
  width: calc(var(--r0) * 2);
  height: calc(var(--r0) * 2);
  margin: calc(var(--r0) * -1) 0 0 calc(var(--r0) * -1);
  border-radius: 50%;
  background: var(--tv-action);
}

.film__view {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--tv-night);
  clip-path: circle(calc(var(--r0) * 0.92) at 50% 50%);
}

.film__view video {
  position: absolute;
  left: 50%;
  top: 50%;
  width: max(100vw, calc((100svh + var(--low, 0px)) * var(--wh)));
  height: max(calc(100svh + var(--low, 0px)), calc(100vw * var(--hw)));
  object-fit: cover;
  transform: translate(-50%, -50%);
  --wh: 16 / 9;
  --hw: 9 / 16;
}

.film__view::after {
  content: '';
  position: absolute;
  inset: 50% 0 0;
  background: linear-gradient(180deg, rgb(30 22 20 / 0), rgb(30 22 20 / 0.62));
}

.film__bar {
  position: absolute;
  left: 0;
  right: 0;
  height: var(--bar);
  background: #120d0c;
  transition: transform 700ms cubic-bezier(0.77, 0, 0.175, 1);
}

.film__bar--top {
  top: 0;
  transform: translateY(-100%);
}

.film__bar--bottom {
  bottom: 0;
  height: calc(var(--bar) + var(--low, 0px));
  transform: translateY(100%);
}

.is-wide .film__bar {
  transform: none;
}

.film__subtitle {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: calc(var(--bar) + var(--low, 0px) + 28px);
  margin: 0;
  color: var(--tv-on-action);
  font-family: var(--tv-font-hand);
  font-size: clamp(26px, 3vw, 46px);
  line-height: 1.15;
  text-align: center;
  text-wrap: balance;
}

.film__subtitle span {
  display: block;
  margin-top: 8px;
  font: 600 16px / 1.4 var(--tv-font-body);
}

.film__controls {
  --tv-focus: var(--tv-page);
  position: absolute;
  left: 0;
  right: 0;
  bottom: var(--low, 0px);
  height: var(--bar);
  color: var(--tv-on-action);
}

.film__controls-in {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: var(--tv-content-width);
  height: 100%;
  margin: 0 auto;
  padding: 0 var(--tv-gutter);
}

.film__subtitle,
.film__controls {
  visibility: hidden;
  opacity: 0;
  transition: opacity 200ms linear, visibility 0s 200ms;
}

.is-wide .film__subtitle,
.is-wide .film__controls {
  visibility: visible;
  opacity: 1;
  transition: opacity 420ms linear 380ms, visibility 0s;
}

.film__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration: none;
  background: linear-gradient(currentColor, currentColor) 0 calc(50% + 14px) / 100% 2px no-repeat;
}

.film__buttons {
  display: flex;
  gap: 24px;
}

.film__pause,
.film__sound {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.film__pause svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: square;
}

.film__sound[aria-pressed='false'] {
  opacity: 0.7;
}

.film__pause:focus-visible,
.film__sound:focus-visible,
.film__link:focus-visible {
  outline: 2px solid var(--tv-page);
  outline-offset: 2px;
}

@media (max-aspect-ratio: 1/1) {
  .film {
    height: 240svh;
    --r0: min(36vw, 21svh);
    --bar: 12svh;
  }

  .film__title span {
    left: 0 !important;
    right: 0 !important;
    top: auto;
    margin: 0;
    font-size: min(30vw, 17svh);
    text-align: center;
  }

  .film__title span:first-child {
    bottom: calc(50% + var(--r0) + 12px);
  }

  .film__title span:last-child {
    top: calc(50% + var(--r0) + 16px);
  }

  .film__view video {
    --wh: 9 / 16;
    --hw: 16 / 9;
  }

  .film__subtitle {
    bottom: calc(var(--bar) + var(--low, 0px) + 20px);
  }
}

/* With reduced motion: nothing pinned, the film on the whole screen, its title in the corner */
@media (prefers-reduced-motion: reduce) {
  .film {
    height: auto;
  }

  .film__stage {
    position: relative;
  }

  .film__title {
    position: absolute;
    z-index: 1;
    left: max(16px, calc(50vw - 608px));
    top: calc(var(--bar) + 24px);
    color: var(--tv-on-action);
  }

  .film__title span {
    position: static !important;
    margin: 0 0.12em 0 0;
    font-size: var(--home-title);
  }

  .film__ring {
    display: none;
  }

  .film__view {
    clip-path: none;
  }

  .film__bar,
  .film__subtitle,
  .film__controls {
    transition: none;
  }
}
</style>
