<script setup lang="ts">
import { formatPrice, governorateName, type StoreOrderPlaced } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'

/**
 * "Commande reçue" (features/orders.md, the design's Order-confirmed). It shows what its own browser
 * kept of the order it just placed; opened anywhere else, only the number: nothing of the customer.
 */
const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const english = computed(() => locale.value === 'en')
const price = (millimes: number) => formatPrice(millimes, english.value ? 'en' : 'fr')
useHead({ title: () => `${t('orderReceived.title')} · TUNIVIBE` })

const number = computed(() => String(route.query.commande ?? route.query.order ?? ''))
const order = ref<StoreOrderPlaced | null>(null)
onMounted(() => {
  try {
    const kept = JSON.parse(sessionStorage.getItem('tunivibe-order') ?? 'null') as StoreOrderPlaced | null
    order.value = kept && kept.number === number.value ? kept : null
  } catch {
    order.value = null
  }
})

const days = computed(() => {
  if (!order.value) return ''
  const { daysFrom, daysTo } = order.value.delivery
  return daysFrom === daysTo ? t('orderReceived.oneDay', { days: daysFrom }) : t('orderReceived.days', { from: daysFrom, to: daysTo })
})
const address = computed(() => {
  if (!order.value) return ''
  const where = order.value.address
  return [`${where.firstName} ${where.lastName}`, where.address, where.city, governorateName(where.governorate, english.value ? 'en' : 'fr'), where.postalCode]
    .filter(Boolean)
    .join(', ')
})
const contact = computed(() =>
  order.value?.contactEmail ? `mailto:${order.value.contactEmail}?subject=${encodeURIComponent(t('orderReceived.contactSubject', { number: number.value }))}` : null,
)
</script>

<template>
  <div class="order-received">
    <section class="order-received__main">
      <h1 class="order-received__title">{{ t('orderReceived.title') }}</h1>
      <p v-if="order" class="order-received__lead">{{ t('orderReceived.thanksNamed', { name: order.firstName, number, email: order.email }) }}</p>
      <p v-else-if="number" class="order-received__lead">{{ t('orderReceived.thanks', { number }) }}</p>

      <h2 class="order-received__subtitle">{{ t('orderReceived.next') }}</h2>
      <ul class="order-received__next">
        <li>{{ t('orderReceived.call') }}</li>
        <li v-if="order">{{ days }}</li>
        <li v-if="order">{{ t('orderReceived.pay', { total: price(order.totalMillimes) }) }}</li>
      </ul>

      <div class="order-received__actions">
        <NuxtLink class="order-received__continue" :to="localePath('index')">{{ t('orderReceived.continue') }}</NuxtLink>
        <TvButton v-if="contact" class="order-received__contact" :href="contact" variant="secondary" size="lg" icon="mail">{{ t('orderReceived.contact') }}</TvButton>
      </div>
    </section>

    <aside v-if="order" class="order-received__order" :aria-label="t('orderReceived.order')">
      <h2 class="order-received__subtitle">{{ t('orderReceived.order') }}</h2>
      <ul class="order-received__lines">
        <li v-for="(line, index) in order.lines" :key="index" class="order-received__line">
          <span class="order-received__photo">
            <img v-if="line.photo" :src="line.photo.urls.small" :width="line.photo.width" :height="line.photo.height" alt="" >
          </span>
          <span>
            <span class="order-received__name">{{ line.name }}</span>
            <span class="order-received__variant">
              {{ t('checkout.line', { colour: english ? line.colourNameEn : line.colourNameFr, size: line.size.toUpperCase(), quantity: line.quantity }) }}
            </span>
          </span>
          <span>{{ price(line.priceMillimes * line.quantity) }}</span>
        </li>
      </ul>
      <div class="order-received__totals">
        <p><span>{{ t('checkout.subtotal') }}</span><span>{{ price(order.subtotalMillimes) }}</span></p>
        <p><span>{{ t('checkout.deliveryRow') }}</span><span>{{ order.deliveryMillimes ? price(order.deliveryMillimes) : t('checkout.free') }}</span></p>
        <p class="order-received__total"><span>{{ t('checkout.total') }}</span><span>{{ price(order.totalMillimes) }}</span></p>
      </div>
      <dl class="order-received__facts">
        <dt>{{ t('orderReceived.deliveredTo') }}</dt>
        <dd>{{ address }}</dd>
        <dt>{{ t('orderReceived.payment') }}</dt>
        <dd>{{ t('checkout.payOnDelivery') }}</dd>
      </dl>
    </aside>
  </div>
</template>

<style scoped>
/* From the design's Order-confirmed: the message and its next steps, the order beside them from 900px */
.order-received {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 40px;
  box-sizing: border-box;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 48px var(--tv-gutter) 96px;
}

.order-received__main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: flex-start;
}

.order-received__title {
  margin: 0;
  font-size: clamp(30px, 3.6vw, 46px);
  line-height: 1.2;
}

.order-received__lead {
  max-width: 34em;
  margin: 0;
  font-size: 18px;
}

.order-received__subtitle {
  margin: 16px 0 0;
  font-size: 20px;
}

.order-received__next {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 20px;
}

.order-received__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  align-items: center;
  margin-top: 16px;
}

.order-received__continue {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  padding: 0 32px;
  border-radius: var(--tv-radius);
  background: var(--tv-accent);
  color: var(--tv-page);
  font-weight: 600;
  text-decoration: none;
}

.order-received__contact {
  white-space: normal;
}

.order-received__order {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 32px;
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

.order-received__order .order-received__subtitle {
  margin: 0;
}

.order-received__lines {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.order-received__line {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  gap: 14px;
  align-items: start;
}

.order-received__photo {
  display: block;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  background: var(--tv-photo);
}

.order-received__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.order-received__name {
  display: block;
  font-weight: 600;
}

.order-received__variant {
  display: block;
  margin-top: 2px;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.order-received__totals {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 20px;
  border-top: 1px solid var(--tv-divider);
}

.order-received__totals p {
  display: flex;
  justify-content: space-between;
  margin: 0;
}

.order-received__total {
  margin-top: 8px !important;
  font-size: 20px;
  font-weight: 600;
}

.order-received__facts {
  display: grid;
  gap: 4px;
  margin: 0;
  padding-top: 20px;
  border-top: 1px solid var(--tv-divider);
}

.order-received__facts dt {
  font-weight: 600;
}

.order-received__facts dd {
  margin: 0 0 12px;
  color: var(--tv-text-muted);
}

/* The page is as wide as the window: a media query, as the container would be the grid itself */
/* A phone keeps the hoodie's name on one line, and both actions as wide as the page */
@media (max-width: 600px) {
  .order-received__order {
    padding: 24px 20px;
  }

  .order-received__continue,
  .order-received__contact {
    box-sizing: border-box;
    width: 100%;
  }
}

@media (min-width: 960px) {
  .order-received {
    grid-template-columns: minmax(0, 1fr) 440px;
    gap: 72px;
    align-items: start;
  }
}
</style>
