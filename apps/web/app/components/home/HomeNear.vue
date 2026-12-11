<script setup lang="ts">
import { formatPrice, type StoreHome } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import type { HomeMedia } from '~/home/media'
import { cameraAt, clamp, follow, pinnedProgress, type CameraPoint } from '~/utils/scene'

/**
 * "De près" (features/home.md): one large photo of one hoodie, and the camera goes from the
 * whole hoodie to the hood, then to the fabric. Shown only with its photo and while that
 * hoodie is on sale; its name and price come from the API.
 */
const props = defineProps<{ media?: HomeMedia['near']; hoodie: StoreHome['near'] }>()
const { t, locale } = useI18n()
const hoodiePath = useHoodiePath()
const NuxtLink = resolveComponent('NuxtLink')
const language = computed(() => (locale.value === 'en' ? 'en' : 'fr'))

/** The preview's framing of the whole hoodie. */
const WHOLE: CameraPoint = { x: 0.49, y: 0.36, zoom: 1 }
const path = computed<CameraPoint[]>(() => (props.media ? [props.media.whole ?? WHOLE, props.media.hood, props.media.fabric] : []))
const beat = ref(0)

const root = useTemplateRef<HTMLElement>('root')
const camera = useTemplateRef<HTMLElement>('camera')
const at = { value: 0 }

/** Frames the photo for this screen: the camera's point at its place on screen. */
function frame(point: CameraPoint, vh: number) {
  const element = camera.value
  if (!element) return
  const vw = window.innerWidth
  const tall = vw < vh
  const height = tall ? Math.max(vh * 0.98, vw * 1.5) : Math.max(vh * 1.5, vw * 0.62)
  const width = height / 1.5
  element.style.width = `${width}px`
  element.style.height = `${height}px`
  element.style.transform = `translate3d(${vw * (tall ? 0.5 : 0.69) - point.x * width * point.zoom}px, ${vh * (tall ? 0.36 : 0.54) - point.y * height * point.zoom}px, 0) scale(${point.zoom})`
}

const { wake } = useScene(root, ({ vh, stepMs }) => {
  const section = root.value
  if (!section) return false
  const stage = section.firstElementChild as HTMLElement
  const aim = pinnedProgress(section.getBoundingClientRect().top, section.offsetHeight, stage.offsetHeight)
  at.value = follow(at.value, aim, 6.5, stepMs)
  const along = clamp(at.value * 1.06)
  frame(cameraAt(path.value, along), vh)
  beat.value = clamp(Math.floor(along * (path.value.length - 1) + 0.5), 0, path.value.length - 1)
  return at.value !== aim
})

// Without motion the photo is still framed, on the whole hoodie
onMounted(() => {
  if (path.value[0]) frame(path.value[0], window.innerHeight)
  wake()
})

const beats = computed(() =>
  props.media
    ? [
        { title: t('home.near.title'), text: props.hoodie ? `${props.hoodie.name}, ${formatPrice(props.hoodie.priceMillimes, language.value)}` : '', hand: true },
        { title: t('home.near.hood'), text: props.media.texts.hood[language.value], hand: false },
        { title: t('home.near.fabric'), text: props.media.texts.fabric[language.value], hand: false },
      ]
    : [],
)
</script>

<template>
  <section v-if="media && hoodie" id="near" ref="root" class="near" aria-labelledby="near-title">
    <div class="near__stage">
      <div ref="camera" class="near__camera">
        <img :src="media.photo.src" :width="media.photo.width" :height="media.photo.height" :alt="media.photo.alt[language]" loading="lazy" >
      </div>
      <div class="near__in">
        <ol class="near__beats">
          <li v-for="(one, index) in beats" :key="index" :class="{ 'is-on': index === beat, 'is-past': index < beat }">
            <h2 v-if="index === 0" id="near-title" class="near__title"><span class="near__hide"><span>{{ one.title }}</span></span></h2>
            <h3 v-else class="near__title"><span class="near__hide"><span>{{ one.title }}</span></span></h3>
            <p :class="['near__text', { 'near__text--hand': one.hand }]">{{ one.text }}</p>
          </li>
        </ol>
        <div>
          <TvButton class="near__button" :as="NuxtLink" :to="hoodiePath(hoodie.slug)">{{ t('home.seeHoodie') }}</TvButton>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .near and .cam */
.near {
  position: relative;
  height: 290svh;
  background: var(--tv-black);
  color: var(--tv-on-action);
  /* The keyboard's focus outline in bone on this dark ground */
  --tv-focus: var(--tv-page);
}

.near__stage {
  position: sticky;
  top: 0;
  height: calc(100svh + var(--low, 0px));
  overflow: hidden;
}

.near__stage::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(13 10 9 / 0.94) 8%, rgb(13 10 9 / 0.7) 36%, rgb(13 10 9 / 0) 58%);
}

.near__camera {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: 0 0;
}

.near__camera::after {
  content: '';
  position: absolute;
  inset: 0 -1px;
  background: linear-gradient(90deg, var(--tv-black), rgb(13 10 9 / 0) 24%, rgb(13 10 9 / 0) 76%, var(--tv-black));
}

.near__camera img {
  display: block;
  width: 100%;
  height: 100%;
}

.near__in {
  position: absolute;
  z-index: 1;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  max-width: var(--tv-content-width);
  margin-inline: auto;
  padding: calc(73px + 48px) var(--tv-gutter) calc(56px + var(--low, 0px));
}

.near__beats {
  display: grid;
  flex: 1;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.near__beats li {
  grid-area: 1 / 1;
  max-width: min(46vw, 600px);
  visibility: hidden;
  transition: visibility 0s 420ms;
}

.near__beats li.is-on {
  visibility: visible;
  transition: none;
}

.near__title {
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: var(--home-title);
  font-weight: 400;
  line-height: 1;
}

.near__hide {
  display: block;
  overflow: hidden;
  padding: 0.24em 0.1em 0.5em 0;
  margin: -0.24em 0 0;
}

.near__hide > span {
  display: block;
  transform: translateY(130%);
  transition: transform 420ms cubic-bezier(0.77, 0, 0.175, 1);
}

.is-past .near__hide > span {
  transform: translateY(-130%);
}

.is-on .near__hide > span {
  transform: none;
  transition: transform 800ms var(--tv-ease) 160ms;
}

.near__text {
  max-width: 34ch;
  margin: 0;
  font-size: var(--tv-size-lead);
  opacity: 0;
  transition: opacity 200ms linear;
}

.near__text--hand {
  font-family: var(--tv-font-hand);
  font-size: clamp(24px, 2.4vw, 34px);
  color: var(--tv-photo);
}

.is-on .near__text {
  opacity: 1;
  transition: opacity 420ms linear 380ms;
}

.near__in :deep(.near__button) {
  background: var(--tv-page);
  color: var(--tv-text);
}

@media (hover: hover) {
  .near__in :deep(.near__button:hover) {
    background: var(--tv-action);
    color: var(--tv-on-action);
  }
}

@media (max-aspect-ratio: 1/1) {
  .near {
    height: 280svh;
  }

  .near__stage::after {
    background: linear-gradient(180deg, rgb(13 10 9 / 0) 34%, rgb(13 10 9 / 0.9) 66%);
  }

  .near__in {
    justify-content: flex-end;
    gap: 20px;
    padding: 0 var(--tv-gutter) calc(28px + var(--low, 0px));
  }

  .near__beats {
    flex: none;
    align-items: end;
  }

  .near__beats li {
    max-width: none;
  }
}

@media (max-height: 540px) and (orientation: landscape) {
  .near__in {
    padding-block: 24px calc(20px + var(--low, 0px));
  }
}

/* With reduced motion: nothing pinned, every part shown, the photo on the whole hoodie */
@media (prefers-reduced-motion: reduce) {
  .near {
    height: auto;
  }

  .near__stage {
    position: relative;
  }

  .near__beats {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 28px;
  }

  .near__beats li {
    visibility: visible;
  }

  .near__beats h3 {
    font-size: clamp(28px, 3vw, 44px);
  }

  .near__hide > span {
    transform: none !important;
  }

  .near__text {
    opacity: 1;
  }
}
</style>
