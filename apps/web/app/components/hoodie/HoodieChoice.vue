<script setup lang="ts">
import type { Size, StoreHoodieColour, StoreHoodieDetail } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { addLabelKey } from '~/utils/hoodie'

/**
 * The colour, the size and "Ajouter au sac" (features/hoodie-page.md). The colours are buttons
 * of a GET form, so each opens its colour's address without JavaScript. Putting the hoodie in
 * the bag comes with the Bag feature: `add` is emitted once a size is chosen.
 */
const props = defineProps<{ hoodie: StoreHoodieDetail; colour: StoreHoodieColour; size: Size | null }>()
const emit = defineEmits<{ colour: [key: string]; size: [size: Size]; add: [] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()

const name = (colour: StoreHoodieColour) => (locale.value === 'en' ? colour.nameEn : colour.nameFr)
const colourLeft = computed(() => props.colour.sizes.some((entry) => entry.inStock))
const crossedOut = computed(() => props.colour.sizes.some((entry) => !entry.inStock))
const label = computed(() => t(addLabelKey(props.hoodie, props.colour)))

const asking = ref(false)
const sizeButtons = useTemplateRef<HTMLButtonElement[]>('sizeButtons')
function choose(size: Size) {
  asking.value = false
  emit('size', size)
}
function add() {
  if (!colourLeft.value) return
  if (props.size === null) {
    asking.value = true
    sizeButtons.value?.find((button) => !button.disabled)?.focus()
    return
  }
  emit('add')
}

// The photos above can change height with the colour: the swatches stay where they were on screen
const colours = useTemplateRef<HTMLElement>('colours')
watch(
  () => props.colour.key,
  async () => {
    if (import.meta.server || !colours.value) return
    const before = colours.value.getBoundingClientRect().top
    await nextTick()
    const after = colours.value?.getBoundingClientRect().top ?? before
    if (after !== before) window.scrollBy({ top: after - before, behavior: 'instant' })
  },
  { flush: 'pre' },
)

const addButton = useTemplateRef<{ $el: HTMLElement }>('addButton')
defineExpose({ add, button: computed(() => addButton.value?.$el ?? null) })
</script>

<template>
  <div class="hoodie-choice">
    <form ref="colours" class="hoodie-choice__group hoodie-choice__colours" method="get" @submit.prevent>
      <span id="hoodie-colour" class="hoodie-choice__title">{{ t('hoodie.colour') }}</span>
      <div class="hoodie-choice__options" role="group" aria-labelledby="hoodie-colour">
        <button
          v-for="one in hoodie.colours"
          :key="one.key"
          class="hoodie-choice__box hoodie-choice__colour"
          type="submit"
          name="colour"
          :value="one.key"
          :aria-pressed="one.key === colour.key"
          @click.prevent="emit('colour', one.key)"
        >
          <span class="hoodie-choice__dot" aria-hidden="true" :style="{ background: one.hex }" />
          {{ name(one) }}
        </button>
      </div>
    </form>

    <div class="hoodie-choice__group">
      <div class="hoodie-choice__head">
        <span id="hoodie-size" class="hoodie-choice__title">{{ t('hoodie.size') }}</span>
        <NuxtLink class="hoodie-choice__guide" :to="localePath('aide-guide-des-tailles')">{{ t('hoodie.sizeGuide') }}</NuxtLink>
      </div>
      <div class="hoodie-choice__options" role="group" aria-labelledby="hoodie-size">
        <button
          v-for="entry in colour.sizes"
          :key="entry.size"
          ref="sizeButtons"
          class="hoodie-choice__box hoodie-choice__size"
          type="button"
          :aria-pressed="size === entry.size"
          :disabled="!entry.inStock"
          :aria-label="entry.inStock ? undefined : t('hoodie.sizeOut', { size: entry.size.toUpperCase() })"
          @click="choose(entry.size)"
        >
          {{ entry.size.toUpperCase() }}
        </button>
      </div>
      <p v-if="crossedOut" class="hoodie-choice__note">{{ t('hoodie.crossedOut') }}</p>
      <p class="hoodie-choice__ask" role="status">{{ asking ? t('hoodie.chooseSize') : '' }}</p>
    </div>

    <div class="hoodie-choice__group">
      <TvButton ref="addButton" class="hoodie-choice__add" size="lg" :disabled="!colourLeft" @click="add">{{ label }}</TvButton>
      <ul class="hoodie-choice__facts">
        <li class="hoodie-choice__fact hoodie-choice__fact--pay"><TvIcon name="cash" :size="22" />{{ t('home.facts.payTitle') }}</li>
        <li class="hoodie-choice__fact"><TvIcon name="delivery" :size="22" />{{ t('home.facts.deliveryText') }}</li>
        <li class="hoodie-choice__fact"><TvIcon name="returns" :size="22" />{{ t('home.facts.returnsText') }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
/* From the design's Product-v2: the colour and size options, the button, the facts under it */
.hoodie-choice {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.hoodie-choice__group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
}

.hoodie-choice__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.hoodie-choice__title {
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.hoodie-choice__guide {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-size: var(--tv-size-small);
  font-weight: 600;
  text-decoration-thickness: 2px;
  text-underline-offset: 7px;
}

.hoodie-choice__options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hoodie-choice__box {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  box-sizing: border-box;
  min-height: 48px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  background: transparent;
  color: var(--tv-text);
  font: inherit;
  cursor: pointer;
  transition:
    background-color var(--tv-dur-hover) ease,
    color var(--tv-dur-hover) ease,
    transform var(--tv-dur-press) var(--tv-ease);
}

.hoodie-choice__colour {
  padding: 0 16px 0 12px;
}

.hoodie-choice__size {
  min-width: 56px;
  padding: 0 12px;
  font-weight: 600;
}

.hoodie-choice__box:active:not(:disabled) {
  transform: scale(0.97);
}

.hoodie-choice__box[aria-pressed='true'] {
  background: var(--tv-text);
  color: var(--tv-page);
}

.hoodie-choice__size:disabled {
  border-color: var(--tv-divider);
  color: var(--tv-text-muted);
  text-decoration: line-through;
  cursor: not-allowed;
}

.hoodie-choice__dot {
  flex: none;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  border: 1px solid var(--tv-text-muted);
  border-radius: 50%;
}

.hoodie-choice__note,
.hoodie-choice__ask {
  margin: 0;
  font-size: var(--tv-size-small);
  color: var(--tv-text-muted);
}

.hoodie-choice__ask {
  color: var(--tv-error);
  font-weight: 600;
}

/* Kept in the page while empty, so screen readers hear it when it speaks; it gives back the gap */
.hoodie-choice__ask:empty {
  margin-top: -12px;
}

.hoodie-choice__add {
  width: 100%;
  min-height: 56px;
}

.hoodie-choice__facts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
  font-size: var(--tv-size-small);
  color: var(--tv-text-muted);
}

.hoodie-choice__fact {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hoodie-choice__fact--pay {
  font-weight: 600;
  color: var(--tv-text);
}

@media (hover: hover) {
  .hoodie-choice__box:not(:disabled, [aria-pressed='true']):hover {
    background: color-mix(in srgb, var(--tv-text) 6%, transparent);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hoodie-choice__box {
    transition: none;
  }

  .hoodie-choice__box:active:not(:disabled) {
    transform: none;
  }
}
</style>
