<script setup lang="ts">
import { TvButton } from '@tunivibe/ui'
import type { HomeMedia } from '~/home/media'
import { inSentence } from '~/utils/drop-name'
import { clamp, follow } from '~/utils/scene'

/**
 * The first screen (features/home.md, "The first screen"). Without the brand's photo: burgundy,
 * a dark disk, and the first line on sale on a label. With it: the street, the disk and the
 * person cut out in front, as in the preview. The page slides over it while it steps back.
 */
const props = defineProps<{
  media?: HomeMedia['top']
  /** The first line on sale, for the label on the disk */
  line: string | null
  /** The shown drop's name, for the button */
  shownName: string | null
  /** Hoodies on sale without a shown drop */
  hasHoodies: boolean
}>()

const { t, locale } = useI18n()
const localePath = useLocalePath()
const NuxtLink = resolveComponent('NuxtLink')
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

const button = computed(() => {
  if (props.shownName) return t('home.seeDrop', { name: inSentence(props.shownName) })
  return props.hasHoodies ? t('home.seeHoodies') : null
})

// ——— Motion: the layers drift with a mouse, and the screen steps back as the page covers it
const root = useTemplateRef<HTMLElement>('root')
const back = useTemplateRef<HTMLElement>('back')
const disk = useTemplateRef<HTMLElement>('disk')
const cue = useTemplateRef<HTMLElement>('cue')
const person = useTemplateRef<HTMLElement>('person')
const words = useTemplateRef<HTMLElement>('words')
const pointer = { x: 0, y: 0, aimX: 0, aimY: 0 }

const { wake } = useScene(root, ({ stepMs }) => {
  const hero = root.value
  const sheet = hero?.nextElementSibling as HTMLElement | null
  if (!hero || !sheet) return false
  const gone = clamp(1 - sheet.getBoundingClientRect().top / hero.offsetHeight)
  hero.style.visibility = gone >= 1 ? 'hidden' : ''
  if (gone >= 1) return false
  pointer.x = follow(pointer.x, pointer.aimX, 5.5, stepMs)
  pointer.y = follow(pointer.y, pointer.aimY, 5.5, stepMs)
  const { x, y } = pointer
  if (back.value) back.value.style.transform = `translate3d(${x * -7}px, ${y * -4 + gone * 34}px, 0) scale(${1 + gone * 0.05})`
  if (disk.value) disk.value.style.transform = `translate3d(${x * -16}px, ${y * -9 + gone * 90}px, 0)`
  if (cue.value) cue.value.style.translate = `${x * -24}px ${y * -12 + gone * 70}px`
  if (person.value) person.value.style.transform = `translate3d(${x * 12}px, ${y * 5 + gone * 34}px, 0) scale(${1 + gone * 0.05})`
  if (words.value) {
    words.value.style.transform = `translate3d(0, ${gone * -70}px, 0)`
    words.value.style.opacity = String(clamp(1.15 - gone * 1.9))
  }
  return pointer.x !== pointer.aimX || pointer.y !== pointer.aimY
})

function aim(event: PointerEvent) {
  if (event.pointerType !== 'mouse') return
  pointer.aimX = (event.clientX / window.innerWidth) * 2 - 1
  pointer.aimY = (event.clientY / window.innerHeight) * 2 - 1
  wake()
}
function rest() {
  pointer.aimX = 0
  pointer.aimY = 0
  wake()
}
</script>

<template>
  <section ref="root" :class="['top', { 'top--photo': media }]" @pointermove="aim" @pointerleave="rest">
    <template v-if="media">
      <div ref="back" class="top__stage top__stage--back">
        <img :src="media.street.src" :width="media.street.width" :height="media.street.height" :alt="media.street.alt[language]" fetchpriority="high" >
      </div>
      <div class="top__scrim" />
    </template>
    <div ref="disk" class="top__disk" aria-hidden="true"><i /><i /></div>
    <p v-if="!media && line" ref="cue" class="top__cue" aria-hidden="true">{{ line }}</p>
    <template v-if="media">
      <div ref="person" class="top__stage top__stage--person">
        <img :src="media.person.src" :width="media.person.width" :height="media.person.height" alt="" fetchpriority="high" >
      </div>
      <div class="top__front" />
    </template>
    <div ref="words" class="top__in">
      <h1 class="top__title">
        <span><span>{{ t('home.title') }}</span></span>
      </h1>
      <p class="top__hand">{{ t('home.subtitle') }}</p>
      <div class="top__act">
        <TvButton v-if="button" class="top__button" :as="NuxtLink" :to="{ hash: '#drop' }">{{ button }}</TvButton>
        <NuxtLink class="top__link" :to="localePath('notre-histoire')">{{ t('home.story') }}</NuxtLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .hero and .bare (docs/plans/2026-12-11-home-preview.html) */
.top {
  position: sticky;
  top: 0;
  z-index: 0;
  height: calc(100svh - var(--tv-band, 0px));
  min-height: 540px;
  overflow: hidden;
  background: var(--tv-action);
  color: var(--tv-on-action);
  /* The keyboard's focus outline in bone, seen on burgundy and on the photo */
  --tv-focus: var(--tv-page);
  container-type: size;
  --sw: max(106cqw, 168cqh);
  --sh: calc(var(--sw) * 0.625);
  --dk: min(72cqw, 50cqh);
}

.top--photo {
  background: var(--tv-night);
  --dk: min(84cqw, calc(0.5 * var(--sh)));
}

.top__stage {
  position: absolute;
  top: -2%;
  left: 50%;
  width: var(--sw);
  aspect-ratio: 1.6;
  margin-left: calc(var(--sw) / -2);
}

.top__stage img {
  display: block;
  width: 100%;
  height: 100%;
}

.top__scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(30 22 20 / 0.55), rgb(30 22 20 / 0.36) 30%, rgb(30 22 20 / 0.36) 55%, rgb(30 22 20 / 0.94));
}

.top__front {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(30 22 20 / 0) 52%, rgb(30 22 20 / 0.82));
}

.top__disk {
  position: absolute;
  left: 50%;
  top: max(92px, calc(0.085 * var(--sh)));
  width: var(--dk);
  height: var(--dk);
  margin-left: calc(var(--dk) / -2);
}

.top__disk i {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: var(--tv-text);
}

.top__disk i + i {
  inset: -5%;
  background: none;
  border: 2px solid rgb(237 230 218 / 0.4);
}

.top--photo .top__disk i:first-child {
  background: var(--tv-action);
}

.top--photo .top__disk i + i {
  border-color: rgb(237 230 218 / 0.55);
}

.top__cue {
  position: absolute;
  left: 50%;
  top: calc(max(92px, calc(0.085 * var(--sh))) + var(--dk) * 0.5);
  z-index: 1;
  width: max-content;
  max-width: min(86cqw, calc(var(--dk) * 1.25));
  margin: 0;
  padding: 0.06em 0.32em 0.16em;
  background: var(--tv-page);
  color: var(--tv-text);
  font-family: var(--tv-font-hand);
  font-size: clamp(30px, 4.6cqw, 72px);
  line-height: 1.12;
  text-align: center;
  text-wrap: balance;
  transform: translate(-50%, -50%) rotate(-5deg);
}

.top__in {
  position: absolute;
  inset: auto 0 0;
  max-width: var(--tv-content-width);
  margin-inline: auto;
  padding: 0 var(--tv-gutter) clamp(32px, 6cqh, 64px);
}

.top__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: clamp(44px, 7cqw, 116px);
  font-weight: 400;
  line-height: 1.05;
}

.top__title > span {
  display: block;
  overflow: hidden;
  padding-bottom: 0.24em;
  margin-bottom: -0.16em;
}

.top__title > span > span {
  display: block;
}

.top__hand {
  margin: 6px 0 0;
  font-family: var(--tv-font-hand);
  font-size: clamp(24px, 2.6cqw, 40px);
  line-height: 1.25;
  color: var(--tv-photo);
}

.top__act {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 32px;
  margin-top: 26px;
}

.top__act :deep(.top__button) {
  max-width: 100%;
  background: var(--tv-page);
  color: var(--tv-text);
  /* A drop's name may be long: the button wraps rather than widen the page */
  white-space: normal;
  text-align: center;
}

.top__link {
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
  .top__act :deep(.top__button:hover) {
    background: var(--tv-text);
    color: var(--tv-page);
  }

  .top--photo .top__act :deep(.top__button:hover) {
    background: var(--tv-action);
    color: var(--tv-on-action);
  }

  .top__link:hover {
    background-size: 0 2px;
    background-position: 100% calc(50% + 14px);
  }
}

@keyframes fade {
  from {
    opacity: 0;
  }
}

@keyframes settle {
  from {
    transform: scale(1.07);
  }
}

@keyframes grow {
  from {
    opacity: 0;
    transform: scale(0.5);
  }
}

@keyframes step {
  from {
    transform: translateY(3%) scale(1.03);
  }
}

@keyframes rise {
  from {
    transform: translateY(106%);
  }
}

@keyframes up {
  from {
    opacity: 0;
    translate: 0 14px;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .top__stage--back img {
    animation: fade 700ms linear both, settle 1800ms var(--tv-ease) both;
  }

  .top__disk i {
    animation: grow 1100ms var(--tv-ease) 260ms both;
  }

  .top__disk i + i {
    animation: grow 1500ms var(--tv-ease) 420ms both;
  }

  .top__cue {
    animation: up 700ms var(--tv-ease) 640ms both;
  }

  .top__stage--person img {
    animation: fade 600ms linear both, step 1500ms var(--tv-ease) both;
  }

  .top__title > span > span {
    animation: rise 900ms var(--tv-ease) 520ms both;
  }

  .top__hand {
    animation: up 700ms var(--tv-ease) 760ms both;
  }

  .top__act {
    animation: up 600ms var(--tv-ease) 860ms both;
  }
}

@media (max-width: 720px) {
  .top__title {
    font-size: 15cqw;
  }

  .top__title > span > span {
    text-wrap: balance;
  }

  .top__act {
    gap: 8px 24px;
  }
}

@media (max-height: 540px) and (orientation: landscape) {
  .top {
    min-height: 0;
  }

  .top__title {
    font-size: min(8cqw, 19cqh);
  }

  .top__hand {
    margin-top: 0;
    font-size: 22px;
  }

  .top__act {
    margin-top: 10px;
  }

  .top__in {
    padding-bottom: 16px;
  }
}
</style>
