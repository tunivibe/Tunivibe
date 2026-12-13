<script setup lang="ts">
import { formatPhone, formatPrice, governorateName, tunisParts, type OrderSlip } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { nextTick, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import AppMessage from '@/components/AppMessage.vue'
import { orderSlips } from '@/lib/orders'

/**
 * The delivery slips of one order or several (features/orders.md, "The delivery slip"): one slip per
 * printed sheet, with what the courier collects. Printing changes nothing on the orders.
 */
const route = useRoute()
const slips = ref<OrderSlip[] | null>(null)
const failed = ref(false)
const numbers = String(route.query.numeros ?? '')
  .split(',')
  .map((one) => one.trim())
  .filter(Boolean)

const day = (moment: string) => {
  const [year, month, date] = tunisParts(moment).day.split('-')
  return `${date}/${month}/${year}`
}

const printAgain = () => window.print()

onMounted(async () => {
  try {
    slips.value = await orderSlips(numbers)
    await nextTick()
    if (slips.value.length) window.print()
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <div class="slips">
    <div class="slips__screen">
      <h1 class="slips__title">Bons de livraison</h1>
      <TvButton v-if="slips?.length" size="md" icon="print" @click="printAgain">Imprimer</TvButton>
    </div>
    <AppMessage v-if="failed" kind="error">Les bons n'ont pas pu être chargés.</AppMessage>
    <p v-else-if="slips && !slips.length" class="slips__screen">Aucune de ces commandes n'a de bon (une commande annulée n'en a pas).</p>

    <article v-for="slip in slips ?? []" :key="slip.number" class="slip">
      <header class="slip__head">
        <div>
          <p class="slip__brand">TUNIVIBE</p>
          <p v-if="slip.shop.email || slip.shop.phone" class="slip__shop">
            <span v-if="slip.shop.phone">{{ formatPhone(slip.shop.phone) }}</span>
            <span v-if="slip.shop.email">{{ slip.shop.email }}</span>
          </p>
        </div>
        <div class="slip__what">
          <h2 class="slip__title">Bon de livraison</h2>
          <p>Commande {{ slip.number }} du {{ day(slip.placedAt) }}</p>
        </div>
      </header>

      <section class="slip__block">
        <h3>Destinataire</h3>
        <p class="slip__recipient">
          <span class="slip__name">{{ slip.recipient.firstName }} {{ slip.recipient.lastName }}</span>
          <span>{{ formatPhone(slip.recipient.phone) }}</span>
          <span>{{ slip.recipient.address }}</span>
          <span>{{ [`${slip.recipient.city}, ${governorateName(slip.recipient.governorate)}`, slip.recipient.postalCode].filter(Boolean).join(' ') }}</span>
        </p>
      </section>

      <section class="slip__block">
        <h3>Articles</h3>
        <table class="slip__lines">
          <tbody>
            <tr v-for="(line, index) in slip.lines" :key="index">
              <td>{{ line.name }}</td>
              <td>{{ line.colourNameFr }}, taille {{ line.size.toUpperCase() }}</td>
              <td class="slip__quantity">{{ line.quantity }}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <p class="slip__collect">Montant à encaisser : {{ formatPrice(slip.toCollectMillimes) }}</p>

      <p v-if="slip.deliveryCompany" class="slip__company">
        {{ [`Transporteur : ${slip.deliveryCompany}`, slip.trackingNumber && `Numéro de suivi : ${slip.trackingNumber}`].filter(Boolean).join(' · ') }}
      </p>
    </article>
  </div>
</template>

<style scoped>
.slips {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.slips__screen {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.slips__title {
  margin: 0;
  font-size: var(--tv-size-page-title);
}

.slip {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 720px;
  padding: 32px;
  border: 1px solid var(--tv-divider);
  background: #fff;
  color: #000;
}

.slip__head {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 16px;
  border-bottom: 2px solid #000;
}

.slip__brand {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 1px;
}

.slip__shop,
.slip__recipient {
  display: flex;
  flex-direction: column;
  margin: 4px 0 0;
}

.slip__what {
  text-align: right;
}

.slip__what p {
  margin: 4px 0 0;
}

.slip__title {
  margin: 0;
  font-size: 20px;
}

.slip__block h3 {
  margin: 0 0 6px;
  font-size: 13px;
  letter-spacing: 0.5px;
  text-transform: uppercase;
}

.slip__recipient {
  font-size: 18px;
}

.slip__name {
  font-weight: 700;
}

.slip__lines {
  width: 100%;
  border-collapse: collapse;
}

.slip__lines td {
  padding: 6px 0;
  border-bottom: 1px solid #ccc;
}

.slip__quantity {
  text-align: right;
}

.slip__collect {
  margin: 0;
  padding: 12px 16px;
  border: 2px solid #000;
  font-size: 22px;
  font-weight: 700;
}

.slip__company {
  margin: 0;
}
</style>

<style>
/* On paper: the slips alone, one per sheet; nothing of the dashboard's frame */
@media print {
  .admin__side,
  .admin__phone,
  .slips__screen {
    display: none !important;
  }

  .admin__main,
  .admin__in {
    margin: 0 !important;
    padding: 0 !important;
  }

  .slip {
    max-width: none;
    border: 0;
    break-after: page;
  }

  .slip:last-child {
    break-after: auto;
  }
}
</style>
