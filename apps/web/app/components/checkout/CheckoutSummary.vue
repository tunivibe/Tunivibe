<script setup lang="ts">
import { formatPrice, type DeliveryCost, type StoreBag } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { formatHold, shownState } from '~/utils/bag'

/**
 * "Ta commande" (features/orders.md, the design's Checkout): the bag's lines, the hold's countdown,
 * the subtotal, the delivery and the total. Folded at the top on a phone.
 */
const props = defineProps<{
  bag: StoreBag
  /** The governorate's delivery; null while none is chosen; 'none' when it can't be delivered to; 'unknown' while not loaded */
  delivery: DeliveryCost | 'none' | 'unknown' | null
  totalMillimes: number
}>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const NuxtLink = resolveComponent('NuxtLink')
const now = useTicker()
const english = computed(() => locale.value === 'en')
const price = (millimes: number) => formatPrice(millimes, english.value ? 'en' : 'fr')

const lines = computed(() => props.bag.lines.map((line) => ({ line, state: shownState(line, props.bag.heldUntil, now.value) })))
const holding = computed(() => lines.value.some(({ state }) => state === 'held'))
const deliveryText = computed(() => {
  if (props.delivery === null) return t('checkout.chooseGovernorateShort')
  if (props.delivery === 'none') return t('checkout.noDelivery')
  if (props.delivery === 'unknown') return '—'
  return props.delivery.free ? t('checkout.free') : price(props.delivery.priceMillimes)
})

// Below 1024px (phones and tablets) the summary is folded under "Voir ta commande"; beside the form it is always open
const wide = ref(true)
let media: MediaQueryList | null = null
const follow = () => (wide.value = media?.matches ?? true)
onMounted(() => {
  media = window.matchMedia?.('(min-width: 1024px)') ?? null
  follow()
  media?.addEventListener('change', follow)
})
onBeforeUnmount(() => media?.removeEventListener('change', follow))
</script>

<template>
  <aside class="checkout-summary" :aria-label="t('checkout.summary')">
    <details class="checkout-summary__fold" :open="wide || undefined">
      <summary class="checkout-summary__toggle">
        <span>{{ t('checkout.showOrder') }}</span>
        <span>{{ price(totalMillimes) }}</span>
      </summary>
      <div class="checkout-summary__body">
        <h2 class="checkout-summary__title">{{ t('checkout.summary') }}</h2>
        <p class="checkout-summary__hold" role="timer">
          {{ holding && bag.heldUntil ? t('bag.holding', { time: formatHold(Date.parse(bag.heldUntil) - now) }) : t('bag.ended') }}
        </p>
        <ul class="checkout-summary__lines">
          <li v-for="{ line, state } in lines" :key="line.id" class="checkout-summary__line">
            <template v-if="line.state === 'gone'">
              <span class="checkout-summary__photo" />
              <span class="checkout-summary__state">{{ t('bag.gone') }}</span>
            </template>
            <template v-else>
              <span class="checkout-summary__photo">
                <img v-if="line.photo" :src="line.photo.urls.small" :width="line.photo.width" :height="line.photo.height" alt="" >
              </span>
              <span>
                <span class="checkout-summary__name">{{ line.name }}</span>
                <span class="checkout-summary__variant">
                  {{ t('checkout.line', { colour: english ? line.colour.nameEn : line.colour.nameFr, size: line.size.toUpperCase(), quantity: line.quantity }) }}
                </span>
                <span v-if="state === 'unavailable'" class="checkout-summary__state">{{ t('bag.unavailable') }}</span>
              </span>
              <span>{{ price(line.priceMillimes * line.quantity) }}</span>
            </template>
          </li>
        </ul>
        <div class="checkout-summary__totals">
          <p class="checkout-summary__subtotal"><span>{{ t('checkout.subtotal') }}</span><span>{{ price(bag.subtotalMillimes) }}</span></p>
          <p class="checkout-summary__delivery"><span>{{ t('checkout.deliveryRow') }}</span><span>{{ deliveryText }}</span></p>
          <p class="checkout-summary__total"><span>{{ t('checkout.total') }}</span><span>{{ price(totalMillimes) }}</span></p>
        </div>
        <TvButton class="checkout-summary__change" :as="NuxtLink" variant="secondary" size="sm" icon="edit" :to="localePath('sac')">{{ t('checkout.changeBag') }}</TvButton>
      </div>
    </details>
  </aside>
</template>

<style scoped>
/* From the design's Checkout aside, and Checkout-phone's folded summary */
.checkout-summary {
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

.checkout-summary__toggle {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  min-height: 56px;
  /* Full width on a phone, its words on the page's edges */
  padding: 0 var(--tv-gutter);
  font-weight: 600;
  cursor: pointer;
  list-style: none;
}

.checkout-summary__toggle::-webkit-details-marker {
  display: none;
}

.checkout-summary__body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 8px var(--tv-gutter) 24px;
}

.checkout-summary__title {
  margin: 0;
  font-size: 20px;
}

.checkout-summary__hold {
  margin: 0;
  padding: 10px 14px;
  background: var(--tv-accent);
  color: var(--tv-page);
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.checkout-summary__lines {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.checkout-summary__line {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: start;
}

.checkout-summary__photo {
  display: block;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  background: var(--tv-photo);
}

.checkout-summary__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.checkout-summary__name {
  display: block;
  font-weight: 600;
  line-height: 1.3;
}

.checkout-summary__variant,
.checkout-summary__state {
  display: block;
  margin-top: 2px;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.checkout-summary__state {
  color: var(--tv-error);
  font-weight: 600;
}

.checkout-summary__totals {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 20px;
  border-top: 1px solid var(--tv-divider);
}

.checkout-summary__totals p {
  display: flex;
  gap: 16px;
  align-items: baseline;
  justify-content: space-between;
  margin: 0;
}

.checkout-summary__total {
  margin-top: 8px !important;
  font-size: 20px;
  font-weight: 600;
}

.checkout-summary__change {
  align-self: flex-start;
}

/* Beside the form (CheckoutView, from 1024px): open, and it follows the page */
@media (min-width: 1024px) {
  .checkout-summary {
    position: sticky;
    top: 24px;
  }

  .checkout-summary__toggle {
    display: none;
  }

  .checkout-summary__body {
    padding: 32px;
  }
}
</style>
