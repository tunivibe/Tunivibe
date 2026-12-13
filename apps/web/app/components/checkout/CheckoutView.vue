<script setup lang="ts">
import { checkoutProblems, deliveryCost, formatPrice, GOVERNORATES, type CheckoutField, type Governorate } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'

/**
 * The checkout (features/orders.md, the design's Checkout, Checkout-errors and Checkout-phone): the
 * customer's details, the delivery of their governorate, payment on delivery, and "Passer la commande".
 */
const { t, locale } = useI18n()
const localePath = useLocalePath()
const NuxtLink = resolveComponent('NuxtLink')
const store = useBag()
const { delivery, failed: deliveryFailed, load: loadDelivery } = useDelivery()
const { values, key, renew, forget } = useCheckoutForm()
const english = computed(() => locale.value === 'en')
const price = (millimes: number) => formatPrice(millimes, english.value ? 'en' : 'fr')

const loaded = ref(false)
onMounted(async () => {
  await Promise.all([store.show(), loadDelivery()])
  loaded.value = true
})

const bag = computed(() => store.bag)
const subtotal = computed(() => bag.value?.subtotalMillimes ?? 0)
const cost = computed(() => (values.governorate && delivery.value ? deliveryCost(delivery.value, values.governorate as Governorate, subtotal.value) : null))
// 'unknown' while the delivery isn't loaded: never read as "On ne livre pas"
const shownDelivery = computed(() => (!values.governorate ? null : !delivery.value ? 'unknown' : (cost.value ?? 'none')))
const total = computed(() => subtotal.value + (cost.value?.priceMillimes ?? 0))
/** A piece no longer available, or no longer on sale: the shop refuses the whole bag until it is removed */
const blocked = computed(() => bag.value?.lines.some((line) => line.state === 'unavailable' || line.state === 'gone') ?? false)
const days = (from: number, to: number) => (from === to ? t('checkout.oneDay', { days: from }) : t('checkout.days', { from, to }))

// ——— The fields' errors: shown once "Passer la commande" was pressed, then kept up to date
const attempted = ref(false)
const refusedFields = ref<CheckoutField[]>([])
watch(values, () => (refusedFields.value = []), { deep: true })
const errors = computed(() => {
  if (!attempted.value) return {}
  const found: Partial<Record<CheckoutField, 'missing' | 'invalid'>> = checkoutProblems(values)
  for (const field of refusedFields.value) found[field] ??= 'invalid'
  return found
})
const problemCount = computed(() => Object.keys(errors.value).length)
const errorOf = (field: CheckoutField) => (errors.value[field] ? t(`checkout.errors.${field}.${errors.value[field]}`) : undefined)
const box = useTemplateRef<HTMLElement>('box')

// ——— Placing the order
const placing = ref(false)
const refusal = ref<string | null>(null)
/** "Retire de ton sac les pièces plus disponibles…", with the bag's link */
const askRemove = ref(false)

async function place() {
  if (placing.value) return
  attempted.value = true
  refusal.value = null
  askRemove.value = false
  if (problemCount.value) {
    await nextTick()
    box.value?.focus()
    return
  }
  if (blocked.value) {
    askRemove.value = true
    return
  }
  // A delivery that didn't load is asked again, never read as "On ne livre pas"
  if (!delivery.value) await loadDelivery()
  if (!delivery.value) {
    refusal.value = t('shop.down')
    return
  }
  if (!cost.value) {
    refusal.value = t('checkout.noDelivery')
    return
  }
  placing.value = true
  const result = await store.placeOrder({ key: key.value, locale: english.value ? 'en' : 'fr', ...values, governorate: values.governorate as Governorate, totalMillimes: total.value })
  placing.value = false
  if ('placed' in result) {
    try {
      sessionStorage.setItem('tunivibe-order', JSON.stringify(result.placed))
    } catch {
      // the "order received" page then shows the number only
    }
    forget()
    await navigateTo(localePath({ name: 'commande-merci', query: { [english.value ? 'order' : 'commande']: result.placed.number } }))
    return
  }
  const { problem } = result
  if (problem.reason === 'down') {
    // The same key again: if the shop kept the order, it answers it
    refusal.value = t('shop.down')
    return
  }
  renew()
  if (problem.reason === 'invalid') {
    refusedFields.value = problem.fields
    await nextTick()
    box.value?.focus()
  } else if (problem.reason === 'bagChanged') {
    if (blocked.value) askRemove.value = true
    else refusal.value = t('checkout.bagChanged')
  } else if (problem.reason === 'totalChanged') {
    refusal.value = t('checkout.totalChanged')
    // A price, or the delivery's, changed: both are read again for the next try
    await Promise.all([store.load(), loadDelivery()])
  } else if (problem.reason === 'noDelivery') {
    refusal.value = t('checkout.noDelivery')
    await loadDelivery()
  } else refusal.value = t('checkout.tooMany')
}
</script>

<template>
  <div class="checkout">
    <h1 class="checkout__title">{{ t('checkout.title') }}</h1>

    <div v-if="loaded && !bag?.lines.length" class="checkout__empty">
      <p class="checkout__empty-title">{{ t('bag.empty') }}</p>
      <TvButton :as="NuxtLink" variant="secondary" size="md" :to="localePath('nouveau-drop')">{{ t('bag.seeDrop') }}</TvButton>
    </div>

    <div v-else-if="bag" class="checkout__grid">
      <form class="checkout__form" novalidate @submit.prevent="place">
        <div v-if="attempted && problemCount" ref="box" class="checkout__problems" role="alert" tabindex="-1">
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7.5 V13" /><path d="M12 16.5 V16.6" /></svg>
          <div>
            <p class="checkout__problems-title">{{ t('checkout.notPlaced') }}</p>
            <p>{{ problemCount === 1 ? t('checkout.fixOne') : t('checkout.fixMany', { count: problemCount }) }}</p>
          </div>
        </div>
        <p class="checkout__guest">{{ t('checkout.guest') }}</p>

        <section class="checkout__section">
          <h2>{{ t('checkout.contact') }}</h2>
          <div class="checkout__pair">
            <CheckoutInput id="checkout-email" v-model="values.email" type="email" autocomplete="email" :label="t('checkout.email')" :hint="t('checkout.emailHint')" :error="errorOf('email')" />
            <CheckoutInput id="checkout-phone" v-model="values.phone" type="tel" autocomplete="tel" :label="t('checkout.phone')" :hint="t('checkout.phoneHint')" :error="errorOf('phone')" />
          </div>
        </section>

        <section class="checkout__section">
          <h2>{{ t('checkout.addressTitle') }}</h2>
          <div class="checkout__pair">
            <CheckoutInput id="checkout-first" v-model="values.firstName" autocomplete="given-name" :maxlength="60" :label="t('checkout.firstName')" :error="errorOf('firstName')" />
            <CheckoutInput id="checkout-last" v-model="values.lastName" autocomplete="family-name" :maxlength="60" :label="t('checkout.lastName')" :error="errorOf('lastName')" />
          </div>
          <CheckoutInput id="checkout-address" v-model="values.address" autocomplete="street-address" :maxlength="200" :label="t('checkout.address')" :hint="t('checkout.addressHint')" :error="errorOf('address')" />
          <div class="checkout__pair">
            <CheckoutInput id="checkout-city" v-model="values.city" autocomplete="address-level2" :maxlength="80" :label="t('checkout.city')" :error="errorOf('city')" />
            <CheckoutInput id="checkout-governorate" v-model="values.governorate" autocomplete="address-level1" :label="t('checkout.governorate')" :error="errorOf('governorate')">
              <template #default="{ describedBy }">
                <select
                  id="checkout-governorate"
                  v-model="values.governorate"
                  autocomplete="address-level1"
                  :aria-invalid="errorOf('governorate') ? 'true' : undefined"
                  :aria-describedby="describedBy"
                >
                  <option value="">{{ t('checkout.chooseGovernorate') }}</option>
                  <option v-for="one in GOVERNORATES" :key="one.key" :value="one.key">{{ english ? one.nameEn : one.nameFr }}</option>
                </select>
              </template>
            </CheckoutInput>
            <CheckoutInput id="checkout-postal" v-model="values.postalCode" autocomplete="postal-code" inputmode="numeric" :maxlength="4" :label="t('checkout.postalCode')" :error="errorOf('postalCode')" />
          </div>
        </section>

        <section class="checkout__section">
          <h2>{{ t('checkout.delivery') }}</h2>
          <div class="checkout__delivery" aria-live="polite">
            <p v-if="!values.governorate" class="checkout__muted">{{ t('checkout.chooseFirst') }}</p>
            <p v-else-if="!delivery" class="checkout__muted">{{ deliveryFailed ? t('shop.down') : '' }}</p>
            <p v-else-if="!cost" class="checkout__muted">{{ t('checkout.noDelivery') }}</p>
            <p v-else class="checkout__option">
              <span>
                <b>{{ cost.area }}</b>
                <span class="checkout__muted">{{ days(cost.daysFrom, cost.daysTo) }}</span>
              </span>
              <span class="checkout__price">{{ cost.free ? t('checkout.free') : price(cost.priceMillimes) }}</span>
            </p>
          </div>
        </section>

        <section class="checkout__section">
          <h2>{{ t('checkout.payment') }}</h2>
          <label class="checkout__option checkout__option--choice">
            <input type="radio" name="checkout-payment" value="cashOnDelivery" checked >
            <span>
              <b>{{ t('checkout.payOnDelivery') }}</b>
              <span class="checkout__muted">{{ t('checkout.payOnDeliveryHelp') }}</span>
            </span>
          </label>
        </section>

        <div class="checkout__end">
          <p v-if="askRemove" class="checkout__refusal" role="alert">
            {{ t('checkout.removeUnavailable') }}
            <NuxtLink :to="localePath('sac')">{{ t('checkout.changeBag') }}</NuxtLink>
          </p>
          <p v-else-if="refusal" class="checkout__refusal" role="alert">{{ refusal }}</p>
          <TvButton class="checkout__place" type="submit" size="lg" :aria-busy="placing || undefined">{{ placing ? t('checkout.placing') : t('checkout.place') }}</TvButton>
          <i18n-t keypath="checkout.accept" tag="p" class="checkout__accept" scope="global">
            <template #terms>
              <NuxtLink :to="localePath('conditions-de-vente')">{{ t('checkout.terms') }}</NuxtLink>
            </template>
          </i18n-t>
        </div>
      </form>

      <CheckoutSummary class="checkout__summary" :bag="bag" :delivery="shownDelivery" :total-millimes="total" />
    </div>
  </div>
</template>

<style scoped>
/* From the design's Checkout: the page up to 1280px, the form and a 440px summary from 900px */
.checkout {
  box-sizing: border-box;
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 48px var(--tv-gutter) 96px;
}

.checkout__title {
  margin: 0 0 24px;
  font-size: clamp(30px, 3.6vw, 46px);
  line-height: 1.2;
}

.checkout__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 40px;
}

.checkout__summary {
  order: -1;
}

.checkout__form {
  display: flex;
  flex-direction: column;
  gap: 32px;
  min-width: 0;
}

.checkout__guest,
.checkout__section h2,
.checkout__accept,
.checkout__refusal,
.checkout__problems p {
  margin: 0;
}

.checkout__section {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 32px;
  border-top: 1px solid var(--tv-divider);
}

.checkout__section h2 {
  font-size: 20px;
}

.checkout__pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}

.checkout__option {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  justify-content: space-between;
  margin: 0;
  padding: 18px 16px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  box-shadow: inset 0 0 0 1px var(--tv-text);
}

.checkout__option--choice {
  justify-content: flex-start;
  cursor: pointer;
}

.checkout__option input {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 2px 0 0;
  accent-color: var(--tv-text);
}

.checkout__option b {
  display: block;
  font-weight: 600;
}

.checkout__muted {
  display: block;
  margin: 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.checkout__price {
  font-weight: 600;
  white-space: nowrap;
}

.checkout__end {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 8px;
}

.checkout__place {
  width: 100%;
}

.checkout__accept {
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.checkout__accept a {
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}

.checkout__refusal,
.checkout__problems {
  padding: 16px;
  border: 1px solid var(--tv-error);
  border-radius: var(--tv-radius);
  font-weight: 600;
}

.checkout__problems {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  font-weight: 400;
}

.checkout__problems:focus {
  outline: 2px solid var(--tv-text);
  outline-offset: 2px;
}

.checkout__problems svg {
  flex: none;
  width: 22px;
  height: 22px;
  margin-top: 1px;
  fill: none;
  stroke: var(--tv-error);
  stroke-width: 1.5;
  stroke-linecap: square;
}

.checkout__problems-title {
  font-weight: 600;
}

.checkout__problems p + p {
  color: var(--tv-text-muted);
}

.checkout__empty {
  display: flex;
  flex-direction: column;
  gap: 16px;
  align-items: flex-start;
}

.checkout__empty-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

/*
 * From 1024px the summary sits open beside the form; below, on tablets and phones, it folds under
 * "Voir ta commande" at the top. CheckoutSummary uses the same width.
 */
@media (min-width: 1024px) {
  .checkout__grid {
    grid-template-columns: minmax(0, 1fr) 440px;
    gap: 72px;
    align-items: start;
  }

  .checkout__summary {
    order: 0;
  }
}

@media (max-width: 1023px) {
  .checkout {
    padding-top: 0;
  }

  .checkout__summary {
    margin: 0 calc(var(--tv-gutter) * -1);
  }

  .checkout__title {
    margin-top: 32px;
  }
}
</style>
