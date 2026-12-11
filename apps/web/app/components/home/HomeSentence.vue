<script setup lang="ts">
import { clamp } from '~/utils/scene'

/**
 * "Streetwear tunisien, / avec ou sans mots." (features/home.md, "The sentence"). While the
 * page goes by, its words darken one by one and the last one gets the brand's dark label.
 * Without motion, the sentence is simply there.
 */
const { t } = useI18n()
const first = computed(() => t('home.sentence.first').split(' '))
const second = computed(() => t('home.sentence.second').split(' '))
const lit = ref(-1)
const scrub = ref(false)
const root = useTemplateRef<HTMLElement>('root')
const total = computed(() => first.value.length + second.value.length + 1)

onMounted(() => {
  scrub.value = !matchMedia('(prefers-reduced-motion: reduce)').matches
})

useScene(root, ({ vh }) => {
  const title = root.value?.querySelector('h2')
  if (!title) return false
  lit.value = Math.round(clamp((vh * 0.8 - title.getBoundingClientRect().top) / (vh * 0.42)) * total.value)
  return false
})

const on = (index: number) => !scrub.value || index < lit.value
</script>

<template>
  <section ref="root" :class="['sentence', { 'is-scrubbed': scrub }]">
    <h2 class="sentence__title">
      <span class="sentence__line">
        <template v-for="(word, index) in first" :key="index"><span :class="['sentence__word', { 'is-on': on(index) }]">{{ word }}</span>{{ ' ' }}</template>
      </span>
      <span class="sentence__line">
        <template v-for="(word, index) in second" :key="index"><span :class="['sentence__word', { 'is-on': on(first.length + index) }]">{{ word }}</span>{{ ' ' }}</template>
        <span :class="['sentence__word', 'sentence__tape', { 'is-on': on(total - 1) }]">{{ t('home.sentence.tape') }}</span>
      </span>
    </h2>
    <p class="sentence__text">{{ t('home.sentence.text') }}</p>
  </section>
</template>

<style scoped>
/* From the preview's .say */
.sentence {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 56px 24px;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: clamp(112px, 19vh, 200px) var(--tv-gutter) clamp(96px, 15vh, 168px);
}

.sentence__title {
  grid-column: 1 / -1;
  margin: 0;
  font-family: var(--tv-font-display);
  font-size: clamp(34px, 8.3vw, 128px);
  font-weight: 400;
  line-height: 1.08;
}

.sentence__line {
  display: block;
  white-space: nowrap;
}

.sentence__word {
  transition: color 420ms var(--tv-ease);
}

.is-scrubbed .sentence__word {
  color: #cfc5b5;
}

.is-scrubbed .sentence__word.is-on {
  color: var(--tv-text);
}

.sentence__tape {
  position: relative;
  z-index: 0;
  display: inline-block;
  padding: 0 0.16em 0.05em 0.12em;
  margin-left: 0.06em;
  color: var(--tv-page);
  transform: rotate(-2deg);
}

.sentence__tape::before {
  content: '';
  position: absolute;
  inset: -0.02em 0 -0.06em;
  z-index: -1;
  background: var(--tv-text);
  transform-origin: 0 50%;
  transition: transform 520ms cubic-bezier(0.77, 0, 0.175, 1);
}

.is-scrubbed .sentence__tape:not(.is-on)::before {
  transform: scaleX(0);
}

.is-scrubbed .sentence__tape.is-on {
  color: var(--tv-page);
  transition-delay: 160ms;
}

.sentence__text {
  grid-column: 8 / -1;
  margin: 0;
  font-size: var(--tv-size-lead);
  color: var(--tv-text-muted);
}

@media (max-width: 720px) {
  .sentence {
    display: block;
  }

  .sentence__title {
    font-size: 15vw;
    line-height: 1.04;
  }

  .sentence__line {
    white-space: normal;
  }

  .sentence__text {
    margin-top: 36px;
  }
}
</style>
