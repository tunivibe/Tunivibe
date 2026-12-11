<script setup lang="ts">
import type { PhotoDto, StoreLine } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { clamp, pinnedProgress } from '~/utils/scene'

/**
 * "Certains hoodies portent une phrase." (features/home.md, "The lines"). Two or three lines
 * pass one by one while the section is pinned: the photo opens from the bottom and the line is
 * written left to right. With reduced motion nothing is pinned: the bars switch the line.
 */
const props = defineProps<{ lines: StoreLine[] }>()
const { t } = useI18n()
const hoodiePath = useHoodiePath()
const NuxtLink = resolveComponent('NuxtLink')

const shown = ref(0)
const pinned = ref(false)
const several = computed(() => props.lines.length > 1)
// A refresh at the release may bring fewer lines than the one on screen
const current = computed(() => Math.min(shown.value, Math.max(0, props.lines.length - 1)))
/** A long line gets smaller, so the longest (80 characters) still fits a phone. */
const fit = (text: string) => Math.min(1, Math.sqrt(30 / Math.max(1, text.length)))
const srcset = (photo: PhotoDto) => `${photo.urls.small} 480w, ${photo.urls.medium} 960w, ${photo.urls.large} 1600w`

const root = useTemplateRef<HTMLElement>('root')
const pin = () => {
  pinned.value = several.value && !matchMedia('(prefers-reduced-motion: reduce)').matches
}
onMounted(pin)
watch(
  () => props.lines.length,
  () => {
    shown.value = current.value
    if (import.meta.client) pin()
  },
)
useScene(root, () => {
  const section = root.value
  if (!section || !pinned.value) return false
  const stage = section.firstElementChild as HTMLElement
  const progress = pinnedProgress(section.getBoundingClientRect().top, section.offsetHeight, stage.offsetHeight)
  shown.value = clamp(Math.floor(progress * props.lines.length * 0.999), 0, props.lines.length - 1)
  return false
})

function go(index: number) {
  const section = root.value
  if (!section || !pinned.value) {
    shown.value = index
    return
  }
  const room = section.offsetHeight - (section.firstElementChild as HTMLElement).offsetHeight
  window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top + (room * (index + 0.5)) / props.lines.length, behavior: 'smooth' })
}
</script>

<template>
  <section v-if="lines.length" ref="root" :class="['lines', { 'is-pinned': pinned }]" :style="{ '--n': lines.length }" aria-labelledby="lines-title">
    <div class="lines__stage">
      <div class="lines__shots">
        <span v-for="(one, index) in lines" :key="one.slug" :class="['lines__shot', { 'is-next': index > current }]">
          <img
            v-if="one.photo"
            :src="one.photo.urls.large"
            :srcset="srcset(one.photo)"
            sizes="(max-width: 720px) 100vw, 50vw"
            :width="one.photo.width"
            :height="one.photo.height"
            :alt="one.name"
            loading="lazy"
          >
        </span>
      </div>
      <div class="lines__talk">
        <h2 id="lines-title" class="lines__title">{{ t('home.lines.title') }}</h2>
        <ol class="lines__says">
          <li v-for="(one, index) in lines" :key="one.slug" :class="{ 'is-on': index === current }">
            <p class="lines__line" :style="{ '--fit': fit(one.line) }">{{ one.line }}</p>
            <p v-if="one.lineSource" class="lines__source">{{ one.lineSource }}</p>
          </li>
        </ol>
        <div class="lines__foot">
          <TvButton class="lines__button" :as="NuxtLink" :to="hoodiePath(lines[current]!.slug)">{{ t('home.seeHoodie') }}</TvButton>
          <div v-if="several" class="lines__steps" role="group" :aria-label="t('home.lines.steps')">
            <button
              v-for="(one, index) in lines"
              :key="one.slug"
              type="button"
              :class="{ 'is-on': index === current }"
              :aria-label="t('home.lines.step', { n: index + 1, total: lines.length })"
              :aria-current="index === current ? 'true' : undefined"
              @click="go(index)"
            />
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* From the preview's .lines, .pin, .shots and .talk */
.lines {
  position: relative;
  background: var(--tv-action);
  color: var(--tv-on-action);
  /* The keyboard's focus outline in bone on this dark ground */
  --tv-focus: var(--tv-page);
}

.lines.is-pinned {
  height: calc(100svh + (var(--n) - 1) * 80svh);
}

.lines__stage {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100svh;
}

.is-pinned .lines__stage {
  position: sticky;
  top: 0;
  height: calc(100svh + var(--low, 0px));
}

.lines__shots {
  position: relative;
  overflow: hidden;
}

.lines__shot {
  position: absolute;
  inset: 0;
  overflow: hidden;
  clip-path: inset(0);
  transition: clip-path 900ms cubic-bezier(0.77, 0, 0.175, 1);
}

.lines__shot img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 1300ms var(--tv-ease);
}

.lines__shot.is-next {
  clip-path: inset(100% 0 0);
}

.lines__shot.is-next img {
  transform: scale(1.12);
}

.lines__talk {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  padding: calc(73px + 48px) max(32px, calc(50vw - 608px)) 56px 72px;
}

.lines__title {
  max-width: 20ch;
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: clamp(28px, 3vw, 44px);
  font-weight: 400;
  line-height: 1.12;
  text-wrap: balance;
}

.lines__says {
  display: grid;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.lines__says li {
  grid-area: 1 / 1;
  visibility: hidden;
  opacity: 0;
  transition: opacity 160ms linear, visibility 0s 160ms;
}

.lines__says li.is-on {
  visibility: visible;
  opacity: 1;
  transition: opacity 160ms linear 140ms, visibility 0s;
}

.lines__line {
  margin: 0;
  font-family: var(--tv-font-hand);
  font-size: calc(clamp(44px, 6.1vw, 104px) * var(--fit));
  line-height: 1.06;
  text-wrap: balance;
  overflow-wrap: anywhere;
  transform: rotate(-2deg);
  transform-origin: 0 50%;
  clip-path: inset(-0.2em 100% -0.3em -0.1em);
}

.is-on .lines__line {
  clip-path: inset(-0.2em -0.2em -0.3em -0.1em);
  transition: clip-path 1000ms cubic-bezier(0.77, 0, 0.175, 1) 160ms;
}

.lines__source {
  max-width: 34ch;
  margin: 28px 0 0;
  font-size: var(--tv-size-lead);
  font-weight: 600;
}

.lines__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.lines__foot :deep(.lines__button) {
  background: var(--tv-page);
  color: var(--tv-text);
}

.lines__steps {
  display: flex;
  gap: 8px;
}

.lines__steps button {
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: linear-gradient(var(--tv-page), var(--tv-page)) 0 50% / 100% 2px no-repeat;
  opacity: 0.4;
  cursor: pointer;
  transition: opacity 240ms var(--tv-ease);
}

.lines__steps button.is-on {
  opacity: 1;
}

.lines__steps button:focus-visible {
  outline: 2px solid var(--tv-page);
  outline-offset: 2px;
}

@media (hover: hover) {
  .lines__foot :deep(.lines__button:hover) {
    background: var(--tv-text);
    color: var(--tv-page);
  }
}

@media (prefers-reduced-motion: reduce) {
  .lines__shot,
  .lines__shot img,
  .lines__says li,
  .is-on .lines__line {
    transition: none;
  }
}

@media (max-width: 720px) {
  .lines__stage {
    grid-template-columns: none;
    grid-template-rows: calc(40svh + 61px) minmax(0, 1fr);
  }

  .lines__shot img {
    object-position: 50% 22%;
  }

  .lines__talk {
    gap: 12px;
    padding: 24px 16px calc(20px + var(--low, 0px));
  }

  .lines__title {
    max-width: none;
    font-size: 24px;
  }

  .lines__line {
    font-size: calc(clamp(38px, 12vw, 60px) * var(--fit));
  }

  .lines__source {
    margin-top: 14px;
    font-size: 16px;
  }

  .lines__foot :deep(.lines__button) {
    min-height: 50px;
    padding: 0 22px;
  }

  .lines__steps button {
    width: 34px;
  }
}

@media (max-height: 540px) and (orientation: landscape) {
  .lines__talk {
    gap: 8px;
    padding: 24px 32px calc(16px + var(--low, 0px));
  }

  .lines__title {
    max-width: none;
    font-size: 22px;
  }

  .lines__line {
    font-size: calc(clamp(28px, 11svh, 48px) * var(--fit));
  }

  .lines__source {
    margin-top: 8px;
    font-size: 16px;
  }
}
</style>
