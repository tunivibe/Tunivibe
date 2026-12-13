<script setup lang="ts">
import {
  correctOrderSchema,
  emailsOf,
  formatPhone,
  formatPrice,
  GOVERNORATES,
  governorateName,
  type Governorate,
  type OrderAction,
  type OrderDetail,
  type OrderEmail,
  type OrderMove,
} from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { computed, onMounted, ref, useId } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppField from '@/components/AppField.vue'
import AppMessage from '@/components/AppMessage.vue'
import AppTextArea from '@/components/AppTextArea.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import OrderStatusMark from '@/components/OrderStatus.vue'
import { ApiError } from '@/lib/api'
import { releaseDay, releaseHour } from '@/lib/drops'
import { correctOrder, getOrder, moveOrder, resendEmail, saveNote, shipOrder } from '@/lib/orders'
import { getSettings } from '@/lib/settings'
import '@/components/fields.css'

/**
 * One order (features/orders.md, the design's Admin-order and Admin-order-phone): its pieces, its history,
 * the team's note, the customer, the delivery; and the actions of its status.
 */
const route = useRoute()
const id = useId()
const number = computed(() => String(route.params.number))

const state = ref<'loading' | 'ready' | 'gone' | 'failed'>('loading')
const order = ref<OrderDetail | null>(null)
const companies = ref<{ id: string; name: string }[]>([])
const message = ref<{ kind: 'success' | 'error'; text: string } | null>(null)
/** The team's note as typed */
const note = ref('')
const busy = ref(false)

async function load() {
  try {
    order.value = await getOrder(number.value)
    note.value = order.value.note
    state.value = 'ready'
  } catch (error) {
    state.value = error instanceof ApiError && error.status === 404 ? 'gone' : 'failed'
  }
}
onMounted(async () => {
  await load()
  // The companies to ship with: without them the page still works
  getSettings().then(
    (settings) => (companies.value = settings.companies.filter((company) => !company.hidden).map((company) => ({ id: company.id!, name: company.name }))),
    () => undefined,
  )
})

const can = (action: OrderAction) => order.value?.actions.includes(action) ?? false

/** Every action answers the order as it is now; a move the order has left reloads it. */
async function act(run: () => Promise<OrderDetail>, success?: string, { fields = false } = {}): Promise<boolean> {
  if (busy.value) return false
  busy.value = true
  message.value = null
  try {
    order.value = await run()
    if (success) message.value = { kind: 'success', text: success }
    return true
  } catch (error) {
    if (error instanceof ApiError && error.status === 409 && (error.body as { reason?: string })?.reason === 'changed') {
      message.value = { kind: 'error', text: 'Cette commande a changé. Recharge-la.' }
      await load()
    } else if (error instanceof ApiError && (error.status === 409 || (fields && error.status === 400))) {
      // A refusal the caller shows on its fields
      throw error
    } else {
      message.value = { kind: 'error', text: "Ça n'a pas marché. Vérifie ta connexion et réessaie." }
    }
    return false
  } finally {
    busy.value = false
  }
}
const move = (action: OrderMove) => act(() => moveOrder(number.value, action, order.value!.status))

// ——— The questions before cancelling and marking returned
const asking = ref<null | { title: string; text: string; confirm: string; cancel: string; action: OrderMove }>(null)
function askCancel() {
  asking.value = {
    title: `Annuler la commande ${number.value} ?`,
    text: 'Les pièces reviennent en stock et le client reçoit un e-mail.',
    confirm: 'Annuler la commande',
    cancel: 'Garder la commande',
    action: 'cancel',
  }
}
function askReturned() {
  asking.value = {
    title: `Marquer la commande ${number.value} retournée ?`,
    text: 'Les pièces reviennent en stock et le colis compte comme refusé pour ce numéro.',
    confirm: 'Marquer retournée',
    cancel: 'Annuler',
    action: 'return',
  }
}
async function answer() {
  const action = asking.value?.action
  asking.value = null
  if (action) await move(action)
}

// ——— "Expédier", and correcting the tracking number
const companyId = ref('')
const trackingNumber = ref('')
const shipErrors = ref<{ company?: string; tracking?: string }>({})
function startShipping() {
  companyId.value = order.value?.deliveryCompany?.id ?? ''
  trackingNumber.value = order.value?.trackingNumber ?? ''
}
const correctingTracking = ref(false)
function startCorrectingTracking() {
  startShipping()
  correctingTracking.value = true
}
async function ship() {
  shipErrors.value = {
    ...(companyId.value ? {} : { company: 'Choisis un transporteur.' }),
    ...(trackingNumber.value.trim() ? {} : { tracking: 'Indique le numéro de suivi.' }),
  }
  if (Object.keys(shipErrors.value).length) return
  const done = await act(() => shipOrder(number.value, { from: order.value!.status, companyId: companyId.value, trackingNumber: trackingNumber.value.trim() }))
  if (done) correctingTracking.value = false
}

// ——— "Corriger": the customer's details and address, never the price
const correcting = ref(false)
const details = ref({ firstName: '', lastName: '', email: '', phone: '', address: '', city: '', governorate: '' as Governorate, postalCode: '' })
const detailErrors = ref<Record<string, string>>({})
function startCorrecting() {
  const { customer, address } = order.value!
  details.value = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    phone: formatPhone(customer.phone),
    address: address.address,
    city: address.city,
    governorate: address.governorate,
    postalCode: address.postalCode ?? '',
  }
  detailErrors.value = {}
  correcting.value = true
}
/** The first problem of each field */
const fieldErrors = (issues: { path: string; message: string }[]) =>
  issues.reduce<Record<string, string>>((found, issue) => (found[issue.path] ? found : { ...found, [issue.path]: issue.message }), {})
async function saveDetails() {
  const input = { from: order.value!.status, ...details.value }
  const checked = correctOrderSchema.safeParse(input)
  detailErrors.value = checked.success ? {} : fieldErrors(checked.error.issues.map((issue) => ({ path: String(issue.path[0]), message: issue.message })))
  if (!checked.success) return
  try {
    const done = await act(() => correctOrder(number.value, input), 'Coordonnées corrigées.', { fields: true })
    if (done) correcting.value = false
  } catch (error) {
    const body = (error as ApiError).body as { reason?: string; message?: string; issues?: { path: string; message: string }[] }
    if (body?.reason === 'deliveryPrice') detailErrors.value = { governorate: body.message! }
    else if (body?.issues) detailErrors.value = fieldErrors(body.issues)
  }
}

// ——— The note
const noteSaved = ref(false)
async function keepNote() {
  noteSaved.value = false
  noteSaved.value = await act(() => saveNote(number.value, note.value))
}

// ——— What the page shows
const price = (millimes: number) => formatPrice(millimes)
const when = (moment: string) => `${releaseDay(moment)} · ${releaseHour(moment)}`
const tel = computed(() => (order.value ? `tel:+216${order.value.customer.phone}` : ''))
const emailNames: Record<OrderEmail, string> = { received: 'réception', confirmed: 'confirmation', shipped: 'expédition', cancelled: 'annulation', team: 'équipe' }
const fieldNames: Record<string, string> = {
  firstName: 'prénom',
  lastName: 'nom',
  email: 'e-mail',
  phone: 'téléphone',
  address: 'adresse',
  city: 'ville',
  governorate: 'gouvernorat',
  postalCode: 'code postal',
}
/** " : téléphone 22 345 678 → 98 765 432, ville Tunis → Ariana", from the history's before and after */
function correctedText({ before = {}, after = {} }: { before?: Record<string, string | null>; after?: Record<string, string | null> }): string {
  const shown = (key: string, value: string | null | undefined) => {
    if (!value) return '—'
    if (key === 'phone') return formatPhone(value)
    if (key === 'governorate') return governorateName(value as Governorate, 'fr')
    return value
  }
  const changes = Object.keys(after).map((key) => `${fieldNames[key] ?? key} ${shown(key, before[key])} → ${shown(key, after[key])}`)
  return changes.length ? ` : ${changes.join(', ')}` : ''
}
function eventText(event: OrderDetail['events'][number]): string {
  const detail = event.detail as { email?: OrderEmail; company?: string; trackingNumber?: string }
  switch (event.type) {
    case 'placed':
      return 'Commande passée'
    case 'confirmed':
      return 'Commande confirmée'
    case 'noAnswer':
      return 'Appel sans réponse'
    case 'detailsCorrected':
      return `Coordonnées corrigées${correctedText(event.detail as { before?: Record<string, string | null>; after?: Record<string, string | null> })}`
    case 'cancelled':
      return 'Commande annulée'
    case 'shipped':
      return `Expédiée avec ${detail.company ?? ''}, numéro ${detail.trackingNumber ?? ''}`
    case 'trackingCorrected':
      return `Numéro de suivi corrigé : ${detail.trackingNumber ?? ''}`
    case 'delivered':
      return 'Livrée'
    case 'returned':
      return 'Retournée'
    case 'emailSent':
      return `E-mail envoyé : ${emailNames[detail.email ?? 'received']}`
    case 'emailFailed':
      return `E-mail non envoyé : ${emailNames[detail.email ?? 'received']}`
  }
}
/** A failed e-mail that can go again: still failed, and still true of the order (emailsOf) */
const failedAt = (event: OrderDetail['events'][number]) => {
  const email = (event.detail as { email?: OrderEmail }).email
  if (event.type !== 'emailFailed' || !email || !order.value) return null
  return order.value.failedEmails.includes(email) && emailsOf(order.value.status).includes(email) ? email : null
}
/** After the customer's address was corrected, the e-mail of the order's status, until it goes again */
const emailToResend = computed<OrderEmail | null>(() => {
  if (!order.value) return null
  const fitting = emailsOf(order.value.status).find((email) => email !== 'team')
  if (!fitting) return null
  let corrected = -1
  let sent = -1
  order.value.events.forEach((event, index) => {
    if (event.type === 'detailsCorrected' && 'email' in ((event.detail as { after?: object }).after ?? {})) corrected = index
    if (event.type === 'emailSent' && (event.detail as { email?: string }).email === fitting) sent = index
  })
  return corrected > sent ? fitting : null
})
/** "Renvoyer" stands beside the last failure of an e-mail only */
const lastFailure = (email: OrderEmail) => {
  let last = -1
  ;(order.value?.events ?? []).forEach((event, index) => {
    if (event.type === 'emailFailed' && (event.detail as { email?: string }).email === email) last = index
  })
  return last
}
async function resend(email: OrderEmail) {
  message.value = null
  try {
    const { sent } = await resendEmail(number.value, email)
    message.value = sent ? { kind: 'success', text: 'E-mail envoyé.' } : { kind: 'error', text: "L'e-mail n'a pas pu être envoyé. Réessaie plus tard." }
  } catch {
    message.value = { kind: 'error', text: "Ça n'a pas marché. Vérifie ta connexion et réessaie." }
  }
  await load()
}
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`
const mainAction = computed(() => (can('confirm') ? 'confirm' : can('deliver') ? 'deliver' : null))
</script>

<template>
  <div v-if="state === 'gone'" class="order__gone">
    <h1 class="order__title">Cette commande n'existe pas.</h1>
    <TvButton :as="RouterLink" to="/commandes" variant="secondary" size="sm">Voir les commandes</TvButton>
  </div>

  <AppMessage v-else-if="state === 'failed'" kind="error">
    Cette commande n'a pas pu être chargée.
    <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
  </AppMessage>

  <div v-else-if="state === 'ready' && order" class="order">
    <div class="order__head">
      <div>
        <nav class="order__crumbs" aria-label="Fil d'Ariane"><RouterLink to="/commandes">Commandes</RouterLink> / <span>Commande {{ order.number }}</span></nav>
        <h1 class="order__title">Commande {{ order.number }} <OrderStatusMark :status="order.status" /></h1>
        <p class="order__placed muted">Passée le {{ when(order.placedAt) }}</p>
      </div>
      <div class="order__tools">
        <TvButton class="order__slip" :href="`/commandes/bons?numeros=${order.number}`" target="_blank" rel="noopener" variant="secondary" size="sm" icon="print">Imprimer le bon de livraison</TvButton>
        <div class="order__actions">
          <TvButton v-if="can('confirm')" size="md" icon="check" :disabled="busy" @click="move('confirm')">Confirmer la commande</TvButton>
          <TvButton v-if="can('no-answer')" variant="secondary" size="md" :disabled="busy" @click="move('no-answer')">Pas de réponse</TvButton>
          <TvButton v-if="can('deliver')" size="md" icon="check" :disabled="busy" @click="move('deliver')">Marquer livrée</TvButton>
          <TvButton v-if="can('return')" variant="secondary" size="md" icon="returns" :disabled="busy" @click="askReturned">Marquer retournée</TvButton>
          <TvButton v-if="can('cancel')" variant="secondary" size="md" icon="close" :disabled="busy" @click="askCancel">Annuler la commande</TvButton>
          <TvButton v-if="can('correct') && !correcting" variant="secondary" size="md" icon="edit" :disabled="busy" @click="startCorrecting">Corriger</TvButton>
        </div>
      </div>
    </div>

    <AppMessage v-if="message" :kind="message.kind">{{ message.text }}</AppMessage>

    <div class="order__columns">
      <div class="order__stack">
        <section class="card" :aria-labelledby="`${id}-items`">
          <h2 :id="`${id}-items`" class="card__title">Articles</h2>
          <ul class="order__lines">
            <li v-for="(line, index) in order.lines" :key="index" class="order__line">
              <span class="order__photo"><img v-if="line.photo" :src="line.photo.urls.small" alt="" /></span>
              <span class="order__what">
                <b>{{ line.name }}</b>
                <span class="order__second muted">{{ line.line ?? 'Sans phrase' }}</span>
              </span>
              <span class="order__colour">{{ line.colourNameFr }}, taille {{ line.size.toUpperCase() }}</span>
              <span class="order__quantity"><span class="order__quantity-word">Quantité </span>{{ line.quantity }}</span>
              <span class="order__money">{{ price(line.priceMillimes * line.quantity) }}</span>
            </li>
          </ul>
          <div class="order__totals">
            <p><span>Sous-total</span><span>{{ price(order.subtotalMillimes) }}</span></p>
            <p><span>Livraison ({{ order.delivery.area }})</span><span>{{ order.deliveryMillimes ? price(order.deliveryMillimes) : 'Offerte' }}</span></p>
            <p class="order__total"><span>Total</span><span>{{ price(order.totalMillimes) }}</span></p>
          </div>
          <p class="note">Paiement à la livraison : le livreur encaisse {{ price(order.totalMillimes) }}.</p>
        </section>

        <section class="card" :aria-labelledby="`${id}-history`">
          <h2 :id="`${id}-history`" class="card__title">Suivi</h2>
          <p v-if="order.status === 'toConfirm'" class="note">
            À confirmer : Appelle le client avant de confirmer.
            {{ order.noAnswers ? `${plural(order.noAnswers, 'appel sans réponse', 'appels sans réponse')}.` : '' }}
          </p>
          <ol class="order__history">
            <li v-for="(event, index) in order.events" :key="index" class="order__event">
              <span>
                {{ eventText(event) }}
                <TvButton v-if="failedAt(event) && lastFailure(failedAt(event)!) === index" variant="secondary" size="sm" icon="mail" @click="resend(failedAt(event)!)">Renvoyer</TvButton>
              </span>
              <span class="muted">{{ [when(event.at), event.by && `par ${event.by}`].filter(Boolean).join(' · ') }}</span>
            </li>
          </ol>
        </section>

        <section class="card" :aria-labelledby="`${id}-note`">
          <h2 :id="`${id}-note`" class="card__title">Note pour l'équipe</h2>
          <AppTextArea v-model="note" label="Note" hint="Seuls toi et ton équipe la voyez." :maxlength="1000" />
          <div class="order__row">
            <TvButton variant="secondary" size="sm" icon="check" :disabled="busy" @click="keepNote">Enregistrer la note</TvButton>
            <span v-if="noteSaved" class="muted" role="status">Note enregistrée.</span>
          </div>
        </section>
      </div>

      <div class="order__stack">
        <section class="card" :aria-labelledby="`${id}-customer`">
          <h2 :id="`${id}-customer`" class="card__title">Client</h2>
          <form v-if="correcting" class="order__correct" @submit.prevent="saveDetails">
            <div class="pair">
              <AppField v-model="details.firstName" label="Prénom" :maxlength="60" :error="detailErrors.firstName" />
              <AppField v-model="details.lastName" label="Nom" :maxlength="60" :error="detailErrors.lastName" />
            </div>
            <AppField v-model="details.email" label="E-mail" :error="detailErrors.email" />
            <AppField v-model="details.phone" label="Téléphone" inputmode="numeric" :error="detailErrors.phone" />
            <AppField v-model="details.address" label="Adresse" :maxlength="200" :error="detailErrors.address" />
            <AppField v-model="details.city" label="Ville" :maxlength="80" :error="detailErrors.city" />
            <div class="field">
              <select v-model="details.governorate" class="field__control" aria-label="Gouvernorat" :aria-invalid="detailErrors.governorate ? 'true' : undefined">
                <option v-for="one in GOVERNORATES" :key="one.key" :value="one.key">{{ one.nameFr }}</option>
              </select>
              <p v-if="detailErrors.governorate" class="field__error">{{ detailErrors.governorate }}</p>
            </div>
            <AppField v-model="details.postalCode" label="Code postal" inputmode="numeric" :maxlength="4" :error="detailErrors.postalCode" />
            <p class="note">Le prix ne change pas : pour changer les articles, annule la commande et laisse le client commander à nouveau.</p>
            <div class="order__row">
              <TvButton size="sm" type="submit" icon="check" :disabled="busy">Enregistrer</TvButton>
              <TvButton variant="secondary" size="sm" @click="correcting = false">Annuler</TvButton>
            </div>
          </form>
          <template v-else>
            <p class="order__customer">
              <b>{{ order.customer.firstName }} {{ order.customer.lastName }}</b>
              <span>{{ formatPhone(order.customer.phone) }}</span>
              <span>{{ order.customer.email }}</span>
            </p>
            <p v-if="emailToResend" class="note">
              L'adresse e-mail a changé.
              <TvButton variant="secondary" size="sm" icon="mail" :disabled="busy" @click="resend(emailToResend)">Renvoyer l'e-mail : {{ emailNames[emailToResend] }}</TvButton>
            </p>
            <TvButton class="order__call" :href="tel" variant="secondary" size="sm" icon="phone">Appeler le client</TvButton>
            <dl class="order__facts">
              <div><dt>Commandes avant celle-ci</dt><dd>{{ order.earlierOrders }}</dd></div>
              <div :class="{ order__alert: order.refused }"><dt>Colis refusés</dt><dd>{{ order.refused }}</dd></div>
            </dl>
          </template>
        </section>

        <section class="card" :aria-labelledby="`${id}-delivery`">
          <h2 :id="`${id}-delivery`" class="card__title">Livraison</h2>
          <p class="order__customer">
            <span>{{ order.address.address }}</span>
            <span>{{ order.address.city }}, {{ governorateName(order.address.governorate) }}</span>
            <span v-if="order.address.postalCode">{{ order.address.postalCode }}</span>
          </p>
          <p class="note">{{ order.delivery.area }} : {{ order.delivery.daysFrom }} à {{ order.delivery.daysTo }} jours ouvrés.</p>
          <template v-if="can('ship') || (can('correct-tracking') && correctingTracking)">
            <div class="field">
              <select v-model="companyId" class="field__control" aria-label="Transporteur" :aria-invalid="shipErrors.company ? 'true' : undefined">
                <option value="">Choisis un transporteur</option>
                <option v-for="company in companies" :key="company.id" :value="company.id">{{ company.name }}</option>
              </select>
              <p v-if="shipErrors.company" class="field__error">{{ shipErrors.company }}</p>
              <p v-if="!companies.length" class="field__hint">Ajoute un transporteur dans <RouterLink to="/reglages">Réglages</RouterLink>.</p>
            </div>
            <AppField v-model="trackingNumber" label="Numéro de suivi" hint="Ajouté quand tu remets le colis." :maxlength="60" :error="shipErrors.tracking" />
            <TvButton size="sm" :icon="can('ship') ? 'delivery' : 'check'" :disabled="busy" @click="ship">{{ can('ship') ? 'Expédier' : 'Enregistrer le numéro' }}</TvButton>
          </template>
          <template v-else-if="order.deliveryCompany">
            <p class="order__customer">
              <span>Transporteur : {{ order.deliveryCompany.name }}</span>
              <span>Numéro de suivi : {{ order.trackingNumber }}</span>
            </p>
            <TvButton v-if="can('correct-tracking')" variant="secondary" size="sm" icon="edit" @click="startCorrectingTracking">Corriger le numéro</TvButton>
          </template>
        </section>
      </div>
    </div>

    <div class="order__phone-bar">
      <TvButton class="order__phone-call" :href="tel" variant="secondary" size="md" icon="phone">Appeler</TvButton>
      <TvButton v-if="mainAction === 'confirm'" size="md" icon="check" :disabled="busy" @click="move('confirm')">Confirmer la commande</TvButton>
      <TvButton v-else-if="mainAction === 'deliver'" size="md" icon="check" :disabled="busy" @click="move('deliver')">Marquer livrée</TvButton>
    </div>
  </div>

  <ConfirmDialog
    :open="asking !== null"
    :title="asking?.title ?? ''"
    :text="asking?.text"
    :confirm="asking?.confirm ?? ''"
    :cancel="asking?.cancel"
    @confirm="answer"
    @cancel="asking = null"
  />
</template>

<style scoped src="@/components/page.css"></style>

<style scoped>
.order {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 96px;
}

.order__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px 24px;
}

.order__crumbs {
  margin-bottom: 4px;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.order__crumbs a {
  color: inherit;
}

.order__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0;
  font-size: var(--tv-size-page-title);
}

.order__placed {
  margin: 4px 0 0;
  font-size: 14px;
}

.order__tools {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}

.order__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}

.order__columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
  align-items: start;
}

.order__stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.order__lines,
.order__history {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

/* The lines' rules follow the card's width, not the screen's */
.order__lines {
  container: order-lines / inline-size;
}

.order__line {
  display: grid;
  grid-template-columns: 48px minmax(0, 1.5fr) minmax(0, 1fr) 32px auto;
  gap: 12px;
  align-items: center;
}

.order__photo {
  display: block;
  overflow: hidden;
  aspect-ratio: 3 / 4;
  background: var(--tv-photo);
}

.order__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.order__second {
  display: block;
  font-size: 14px;
}

.order__money {
  text-align: right;
  white-space: nowrap;
}

.order__totals {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--tv-divider);
}

.order__totals p {
  display: flex;
  justify-content: space-between;
  margin: 0;
}

.order__total {
  font-size: 18px;
  font-weight: 600;
}

.order__event {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-left: 14px;
  border-left: 2px solid var(--tv-divider);
}

.order__event .muted {
  font-size: 13px;
}

.order__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

.order__customer {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
}

.order__facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin: 0;
}

.order__facts dt {
  color: var(--tv-text-muted);
  font-size: 13px;
}

.order__facts dd {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.order__alert dd {
  color: var(--tv-error);
}

.order__correct {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.order__phone-bar {
  display: none;
}

@media (max-width: 879px) {
  .order__columns {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* A narrow card (a phone, or beside the customer at 1024): Admin-order-phone's line,
   the photo, the piece's words stacked, the price */
@container order-lines (max-width: 560px) {
  .order__line {
    grid-template-areas:
      'photo what money'
      'photo colour money'
      'photo quantity money';
    grid-template-columns: 48px minmax(0, 1fr) auto;
    row-gap: 2px;
    align-items: start;
  }

  .order__photo {
    grid-area: photo;
  }

  .order__what {
    grid-area: what;
  }

  .order__colour,
  .order__quantity {
    color: var(--tv-text-muted);
    font-size: 14px;
  }

  .order__colour {
    grid-area: colour;
    margin-top: 4px;
  }

  .order__quantity {
    grid-area: quantity;
  }

  .order__money {
    grid-area: money;
  }
}

/* Words for screen readers on a wide card, where the column says it */
@container order-lines (min-width: 561px) {
  .order__quantity-word {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}

/* On a phone: the design's sticky bar, "Call" and the main action */
@media (max-width: 719px) {

  .order__tools {
    align-items: stretch;
  }

  .order__actions {
    justify-content: flex-start;
  }

  .order__phone-bar {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
    display: flex;
    gap: 12px;
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
    border-top: 1px solid var(--tv-divider);
    background: var(--tv-page);
  }

  .order__phone-bar > * {
    flex: 1;
  }


}
</style>
