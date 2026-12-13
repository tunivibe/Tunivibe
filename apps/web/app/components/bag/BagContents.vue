<script setup lang="ts">
import { formatPrice } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'
import { bagProblemKey, formatHold, shownState } from '~/utils/bag'

/**
 * What the bag shows, in its panel and on its page (features/bag.md): the hold's countdown, the
 * lines, the subtotal and "Commander"; the empty bag; the last bag known when the API doesn't answer.
 */
const props = defineProps<{ inPanel?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const store = useBag()
const now = useTicker()
const NuxtLink = resolveComponent('NuxtLink')

const bag = computed(() => store.bag)
const lines = computed(() => (bag.value?.lines ?? []).map((line) => ({ line, state: shownState(line, bag.value?.heldUntil ?? null, now.value) })))
const holding = computed(() => lines.value.some(({ state }) => state === 'held'))
const notHoldable = computed(() => lines.value.some(({ line }) => line.state !== 'gone' && !line.holdable))
const english = computed(() => locale.value === 'en')
</script>

<template>
  <div class="bag">
    <p v-if="store.down" class="bag__down" role="status">
      {{ t('shop.down') }}
      <button class="bag__retry" type="button" @click="store.load()">{{ t('shop.retry') }}</button>
    </p>

    <div v-if="!lines.length" class="bag__empty">
      <p class="bag__empty-title">{{ t('bag.empty') }}</p>
      <p>{{ t('bag.emptyHelp') }}</p>
      <TvButton :as="NuxtLink" variant="secondary" size="md" :to="localePath('nouveau-drop')" @click="emit('close')">{{ t('bag.seeDrop') }}</TvButton>
    </div>

    <template v-else>
      <p class="bag__hold" role="timer" :class="{ 'bag__hold--ended': !holding }">
        {{ holding && bag?.heldUntil ? t('bag.holding', { time: formatHold(Date.parse(bag.heldUntil) - now) }) : t('bag.ended') }}
      </p>
      <p v-if="!holding && notHoldable" class="bag__note">{{ t('bag.stillOrder') }}</p>
      <ul class="bag__lines">
        <BagLine v-for="{ line, state } in lines" :key="line.id" :line="line" :state="state" @quantity="store.setQuantity(line.id, $event)" />
      </ul>
      <p v-if="store.message" class="bag__message" role="status">{{ t(bagProblemKey(store.message)) }}</p>
      <div class="bag__foot">
        <p class="bag__subtotal">
          <span>{{ t('bag.subtotal') }}</span>
          <span>{{ formatPrice(bag?.subtotalMillimes ?? 0, english ? 'en' : 'fr') }}</span>
        </p>
        <p class="bag__delivery">{{ t('bag.delivery') }}</p>
        <TvButton class="bag__order" :as="NuxtLink" size="lg" :to="localePath('commande')" @click="emit('close')">{{ t('bag.order') }}</TvButton>
        <button v-if="props.inPanel" class="bag__continue" type="button" @click="emit('close')">{{ t('bag.continue') }}</button>
        <NuxtLink v-else class="bag__continue" :to="localePath('index')">{{ t('bag.continue') }}</NuxtLink>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* From the design's Bag-panel and Bag-empty */
.bag {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
}

.bag__down,
.bag__message {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 16px 0 0;
  color: var(--tv-error);
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.bag__retry {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--tv-text);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.bag__hold {
  margin: 16px 0 0;
  padding: 10px 14px;
  background: var(--tv-action);
  color: var(--tv-on-action);
  font-size: var(--tv-size-small);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.bag__hold--ended {
  background: var(--tv-photo);
  color: var(--tv-text);
}

.bag__note {
  margin: 8px 0 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.bag__lines {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  list-style: none;
}

.bag__foot {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px 0 0;
}

.bag__subtotal {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.bag__delivery {
  margin: 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.bag__order {
  width: 100%;
  min-height: 56px;
  margin-top: 4px;
}

.bag__continue {
  align-self: center;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 7px;
  cursor: pointer;
}

.bag__empty {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 32px 0;
}

.bag__empty p {
  margin: 0;
  color: var(--tv-text-muted);
}

.bag__empty .bag__empty-title {
  color: var(--tv-text);
  font-size: var(--tv-size-section);
  font-weight: 600;
}
</style>
