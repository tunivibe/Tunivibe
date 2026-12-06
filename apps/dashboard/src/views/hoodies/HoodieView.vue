<script setup lang="ts">
import { AUDIENCES, formatPrice, LIMITS, parsePrice, SIZES, type ColourRef, type ProductDetail, type ShownStatus, type Size } from '@tunivibe/schemas'
import { TvButton, TvIcon, TvProductCard, TvTape } from '@tunivibe/ui'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter, type RouteLocationNormalized } from 'vue-router'
import AppChoice from '@/components/AppChoice.vue'
import AppField from '@/components/AppField.vue'
import AppMessage from '@/components/AppMessage.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppTextArea from '@/components/AppTextArea.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { ApiError } from '@/lib/api'
import {
  addColour,
  afterSave,
  applyStockConflict,
  bodyOf,
  errorsOf,
  formOf,
  isChanged,
  isStockOnly,
  moveColour,
  movePhoto,
  newForm,
  newId,
  removeColour,
  stockKey,
  stockLeft,
  toggleSize,
  type HoodieForm,
} from '@/lib/hoodieForm'
import { audienceLabels, conflictOf, createHoodie, deleteHoodie, getHoodie, sizeLabel, updateHoodie } from '@/lib/hoodies'
import { guardUnsavedWork } from '@/lib/unsavedWork'
import { usePhotoUploads } from '@/lib/usePhotoUploads'
import { useSessionStore } from '@/stores/session'
import ColourBlock from './ColourBlock.vue'
import ColoursPanel from './ColoursPanel.vue'
import HoodieStatus from './HoodieStatus.vue'

const audienceOptions = AUDIENCES.map((value) => ({ value, label: audienceLabels[value] }))
const sizeOptions = SIZES.map((value) => ({ value, label: sizeLabel(value) }))
const statusOptions = [
  { value: 'live' as const, label: 'En ligne' },
  { value: 'draft' as const, label: 'Brouillon' },
]

const route = useRoute()
const router = useRouter()
const session = useSessionStore()
const page = useTemplateRef<HTMLElement>('page')

const state = ref<'loading' | 'ready' | 'gone' | 'failed'>('loading')
/** The fields as typed, and the hoodie as the API last gave it (null for a new one) */
const form = ref<HoodieForm>(newForm(newId()))
const base = ref<ProductDetail | null>(null)
const changed = computed(() => isChanged(form.value, base.value))

const isNew = computed(() => base.value === null)
const title = computed(() => base.value?.name ?? 'Nouveau hoodie')
const shownStatus = computed<ShownStatus>(() => {
  if (!base.value || base.value.status === 'draft') return 'draft'
  return base.value.colours.some((entry) => Object.values(entry.stock).some((pieces) => pieces > 0)) ? 'live' : 'soldOut'
})
const onlineSince = computed(() => {
  const date = base.value?.firstLiveAt
  return date ? new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Tunis' }) : ''
})
const cardPrice = computed(() => {
  const millimes = parsePrice(form.value.price)
  return millimes === null ? '' : formatPrice(millimes)
})

// ——— Opening

function start(detail: ProductDetail | null) {
  base.value = detail
  form.value = detail ? formOf(detail) : newForm(newId())
  unanswered = null
  late = []
  forgetMessages()
  state.value = 'ready'
}

async function load() {
  const id = String(route.params.id)
  state.value = 'loading'
  try {
    const detail = await getHoodie(id)
    if (String(route.params.id) === id) start(detail)
  } catch (error) {
    state.value = error instanceof ApiError && (error.status === 404 || error.status === 400) ? 'gone' : 'failed'
  }
}

// ——— Messages

type Notice = 'success' | 'incomplete' | 'stock' | 'missing' | 'changed' | 'refused' | 'failed' | 'notDeleted'
const notice = ref<Notice | null>(null)
/** After a first try, the messages follow what is typed */
const tried = ref(false)
const serverErrors = ref<Record<string, string>>({})
const missingPhotos = ref<string[]>([])
const errors = computed(() => ({ ...(tried.value ? errorsOf(form.value) : {}), ...serverErrors.value }))

const notices: Record<Notice, string> = {
  success: 'Modifications enregistrées.',
  incomplete: 'Il manque encore quelque chose : regarde les champs en rouge.',
  stock: "Rien n'est enregistré : le stock a changé pendant ce temps.",
  missing: "Rien n'est enregistré : une photo ou une couleur n'existe plus.",
  changed: "Quelqu'un a modifié ce hoodie pendant ce temps. Recharge la page pour voir sa version ; tes changements non enregistrés seront perdus.",
  refused: "Certaines informations n'ont pas été acceptées. Vérifie les champs et réessaie.",
  failed: "L'enregistrement a échoué. Vérifie ta connexion et réessaie.",
  notDeleted: "Le hoodie n'a pas pu être supprimé. Vérifie ta connexion et réessaie.",
}
const shownNotice = computed(() => (notice.value === 'incomplete' && Object.keys(errors.value).length === 0 ? null : notice.value))

function forgetMessages() {
  notice.value = null
  tried.value = false
  serverErrors.value = {}
  missingPhotos.value = []
}

watch(changed, (isNow) => {
  if (isNow && notice.value === 'success') notice.value = null
})

async function goToFirstError() {
  await nextTick()
  page.value?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus()
}

// ——— Saving (features/hoodies.md, "Saving, precisely")

interface Attempt {
  saveId: string
  sent: HoodieForm
  /** The hoodie's version once this save is applied; a save of stock numbers only doesn't change it */
  version: number
}
const saving = ref(false)
/** A save whose answer never came: it may have worked */
let unanswered: Attempt | null = null
/** Saves the API didn't know when the page checked; one may still arrive, very late */
let late: Attempt[] = []

const { uploads, sending, send: sendPhotos, dismiss, forget, forgetRefused } = usePhotoUploads((colourId, photo) => {
  form.value.colours.find((entry) => entry.colour.id === colourId)?.photos.push(photo)
})

async function save() {
  if (saving.value || sending.value) return
  forgetMessages()
  forgetRefused()
  tried.value = true
  if (Object.keys(errors.value).length > 0) {
    notice.value = 'incomplete'
    await goToFirstError()
    return
  }
  saving.value = true
  try {
    if (unanswered && !(await findOutWhatHappened(unanswered))) return
    if (base.value && !changed.value) notice.value = 'success'
    else await send()
  } finally {
    saving.value = false
  }
}

async function send() {
  const before = base.value
  const attempt: Attempt = {
    saveId: newId(),
    sent: JSON.parse(JSON.stringify(form.value)) as HoodieForm,
    version: before ? before.version + (isStockOnly(form.value, before) ? 0 : 1) : 1,
  }
  try {
    const detail = before
      ? await updateHoodie(form.value.id, bodyOf(form.value, before, attempt.saveId))
      : await createHoodie(bodyOf(form.value, null, attempt.saveId))
    accept(detail, attempt.sent)
    notice.value = 'success'
  } catch (error) {
    await explain(error, attempt)
  }
}

/** Goes on from the saved hoodie, with whatever was typed since. */
function accept(detail: ProductDetail, sent: HoodieForm) {
  const next = afterSave(form.value, sent, detail)
  form.value = next.form
  base.value = next.base
  unanswered = null
  late = []
  tried.value = false
  if (route.name === 'hoodie-nouveau') void router.replace(`/hoodies/${detail.id}`)
}

/** Before trying again: did the save without an answer work? True when there is something left to send. */
async function findOutWhatHappened(attempt: Attempt): Promise<boolean> {
  try {
    const found = await getHoodie(form.value.id)
    const worked = found.recentSaveIds.includes(attempt.saveId)
    // It worked, then a colleague changed the hoodie: going on would overwrite their version
    if (worked && found.version !== attempt.version) {
      notice.value = 'changed'
      return false
    }
    if (worked) accept(found, attempt.sent)
    else late.push(attempt)
    unanswered = null
    return true
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) {
      notice.value = 'failed'
      return false
    }
    if (base.value) state.value = 'gone'
    late.push(attempt)
    unanswered = null
    return state.value === 'ready'
  }
}

/** The "change by someone else" may be our own first try, which arrived very late: then go on from it. */
async function goOnFromLateSave(): Promise<boolean> {
  if (late.length === 0) return false
  const found = await getHoodie(form.value.id).catch(() => null)
  const own = found && late.find((attempt) => found.recentSaveIds.includes(attempt.saveId) && found.version === attempt.version)
  if (!own) return false
  accept(found, own.sent)
  if (changed.value) await send()
  else notice.value = 'success'
  return true
}

async function explain(error: unknown, attempt: Attempt) {
  const conflict = conflictOf(error)
  if (conflict?.reason === 'stock') {
    const { base: next, messages } = applyStockConflict(form.value, base.value, conflict.current)
    base.value = next
    serverErrors.value = messages
    notice.value = 'stock'
    await goToFirstError()
  } else if (conflict?.reason === 'missing') {
    missingPhotos.value = conflict.photoIds
    serverErrors.value = Object.fromEntries(
      conflict.colourIds.map((id) => [`colour.${id}`, 'Cette couleur a été supprimée de la liste. Retire-la ou crée-la à nouveau.']),
    )
    notice.value = 'missing'
    await goToFirstError()
  } else if (conflict) {
    if (!(await goOnFromLateSave())) notice.value = 'changed'
  } else if (error instanceof ApiError && error.status === 404) {
    state.value = 'gone'
  } else if (error instanceof ApiError && error.status === 400) {
    notice.value = 'refused'
  } else if (!(error instanceof ApiError && error.status === 401)) {
    unanswered = attempt
    notice.value = 'failed'
  }
}

/** A new hoodie whose first save worked without an answer has its own address by now. */
async function reload() {
  if (route.name === 'hoodie-nouveau') await router.replace(`/hoodies/${form.value.id}`)
  else await load()
}

// ——— Asking first

interface Question {
  title: string
  text?: string
  confirm: string
  act: () => void | Promise<void>
}
const question = ref<Question | null>(null)

async function answer() {
  const { act } = question.value!
  question.value = null
  await act()
}

function chooseSizes(sizes: Size[]) {
  const size = SIZES.find((one) => sizes.includes(one) !== form.value.sizes.includes(one))
  if (!size) return
  const left = form.value.sizes.includes(size) ? stockLeft(form.value, { size }) : 0
  if (left === 0) {
    toggleSize(form.value, size)
    return
  }
  question.value = {
    title: `La taille ${sizeLabel(size)} a encore ${left} ${left > 1 ? 'pièces' : 'pièce'}. La retirer quand même ?`,
    confirm: 'Retirer',
    act: () => toggleSize(form.value, size),
  }
}

function askToRemoveColour({ id, nameFr }: ColourRef) {
  const act = () => {
    forget(id)
    removeColour(form.value, id)
  }
  const entry = form.value.colours.find((one) => one.colour.id === id)!
  const isEmpty = entry.photos.length === 0 && stockLeft(form.value, { colourId: id }) === 0 && !uploads.value.some((upload) => upload.colourId === id)
  if (isEmpty) act()
  else question.value = { title: `Retirer ${nameFr} ?`, text: "Ses photos et son stock seront effacés à l'enregistrement.", confirm: 'Retirer', act }
}

function askToDelete() {
  question.value = {
    title: `Supprimer ${title.value} ?`,
    text: "Ses photos et son stock seront effacés. C'est définitif.",
    confirm: 'Supprimer',
    act: async () => {
      try {
        await deleteHoodie(form.value.id)
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) {
          notice.value = 'notDeleted'
          return
        }
      }
      leaving = true
      await router.push('/hoodies')
    },
  }
}

// ——— Leaving

let leaving = false
const mayLeave = () => leaving || state.value !== 'ready' || !session.member || (!changed.value && !sending.value)

function askToLeave(proceed: () => Promise<unknown>) {
  question.value = {
    title: 'Quitter sans enregistrer ?',
    text: 'Tes changements seront perdus.',
    confirm: 'Quitter',
    act: async () => {
      leaving = true
      await proceed()
    },
  }
}

const stopAsking = router.beforeEach((to: RouteLocationNormalized) => {
  if (mayLeave() || to.path === route.path || to.path === `/hoodies/${form.value.id}`) return true
  askToLeave(() => router.push(to.fullPath))
  return false
})
const stopGuarding = guardUnsavedWork((proceed) => {
  if (mayLeave()) return false
  askToLeave(proceed)
  return true
})

const onCloseTab = (event: BeforeUnloadEvent) => {
  if (!mayLeave()) event.preventDefault()
}
onMounted(() => window.addEventListener('beforeunload', onCloseTab))
onBeforeUnmount(() => {
  stopAsking()
  stopGuarding()
  window.removeEventListener('beforeunload', onCloseTab)
})

// ——— Colours and stock

const panelOpen = ref(false)

function add(colour: ColourRef) {
  addColour(form.value, colour)
  panelOpen.value = false
}

/** A corrected colour shows at once; it isn't a change of this hoodie. */
function showCorrected(colour: ColourRef) {
  for (const list of [form.value.colours, form.value.removed, base.value?.colours ?? []]) {
    for (const entry of list) if (entry.colour.id === colour.id) entry.colour = colour
  }
}

function typeStock(colourId: string, size: Size, typed: string) {
  form.value.colours.find((entry) => entry.colour.id === colourId)!.stock[size] = typed
  delete serverErrors.value[stockKey(colourId, size)]
}

// Last, because it runs at once and uses everything above
watch(
  () => [route.name, route.params.id],
  () => {
    if (route.name === 'hoodie-nouveau') start(null)
    // After creating a hoodie the address becomes its own: everything is already here
    else if (route.name === 'hoodie' && (base.value === null || route.params.id !== base.value.id)) void load()
  },
  { immediate: true },
)
</script>

<template>
  <div v-if="state === 'gone'" class="hoodie__gone">
    <h1 class="title">Ce hoodie n'existe plus.</h1>
    <TvButton :as="RouterLink" to="/hoodies" variant="secondary" size="md">Voir les hoodies</TvButton>
  </div>

  <AppMessage v-else-if="state === 'failed'" kind="error">
    Ce hoodie n'a pas pu être chargé.
    <button class="link" type="button" @click="load">Réessayer</button>
  </AppMessage>

  <div v-else-if="state === 'ready'" ref="page" class="hoodie">
    <div class="head">
      <div class="head__words">
        <nav class="crumbs" aria-label="Fil d'Ariane"><RouterLink to="/hoodies">Hoodies</RouterLink> / <span>{{ title }}</span></nav>
        <h1 class="title head__title"><span class="head__name">{{ title }}</span> <HoodieStatus v-if="!isNew" :status="shownStatus" /></h1>
      </div>
      <div class="save">
        <AppMessage v-if="shownNotice" class="save__notice" :kind="shownNotice === 'success' ? 'success' : 'error'">
          {{ notices[shownNotice] }}
          <button v-if="shownNotice === 'changed'" class="link" type="button" @click="reload">Recharger</button>
        </AppMessage>
        <TvButton class="save__button" size="md" :disabled="saving || sending" @click="save">Enregistrer</TvButton>
      </div>
    </div>

    <div class="columns">
      <div class="stack">
        <section class="card" aria-labelledby="hoodie-essentiel">
          <h2 id="hoodie-essentiel" class="card__title">L'essentiel</h2>
          <div class="pair">
            <AppField v-model="form.name" label="Nom" :maxlength="LIMITS.name" :error="errors.name" />
            <AppField v-model="form.price" label="Prix en TND" :hint="errors.price ? undefined : 'Par exemple 89 ou 89,500.'" inputmode="decimal" :maxlength="20" :error="errors.price" />
          </div>
          <AppChoice v-model="form.audience" legend="Pour" :options="audienceOptions" />
          <AppChoice :model-value="form.sizes" legend="Tailles" :options="sizeOptions" multiple :error="errors.sizes" @update:model-value="chooseSizes" />
        </section>

        <section class="card" aria-label="La phrase">
          <AppSwitch v-model="form.hasLine" label="Ce hoodie porte une phrase" />
          <template v-if="form.hasLine">
            <div class="pair">
              <AppField v-model="form.line" label="La phrase imprimée" hint="En lettres latines, comme sur le hoodie." :maxlength="LIMITS.line" :error="errors.line" />
              <AppField v-model="form.lineSource" label="D'où elle vient" hint="La chanson, l'artiste ou la rue. Facultatif." :maxlength="LIMITS.lineSource" :error="errors.lineSource" />
            </div>
            <div v-if="form.line.trim()" class="preview">
              <p class="note">Sur la boutique</p>
              <TvTape :text="form.line.trim()" :size="30" />
            </div>
          </template>
        </section>

        <section class="card" aria-labelledby="hoodie-couleurs">
          <div class="card__head">
            <h2 id="hoodie-couleurs" class="card__title">Couleurs, photos et stock</h2>
            <TvButton variant="secondary" size="sm" @click="panelOpen = true">
              <TvIcon name="plus" :size="18" />
              Ajouter une couleur
            </TvButton>
          </div>
          <p v-if="errors.colours" class="field__error" tabindex="-1" data-invalid>{{ errors.colours }}</p>
          <p v-if="form.colours.length === 0" class="note">Ajoute les couleurs de ce hoodie. Chacune a ses photos et son stock.</p>
          <div v-else>
            <ColourBlock
              v-for="(entry, position) in form.colours"
              :key="entry.colour.id"
              :entry="entry"
              :sizes="form.sizes"
              :position="position"
              :count="form.colours.length"
              :uploads="uploads.filter((upload) => upload.colourId === entry.colour.id)"
              :missing-photos="missingPhotos"
              :errors="errors"
              @stock="(size, typed) => typeStock(entry.colour.id, size, typed)"
              @files="(files, room) => sendPhotos(entry.colour.id, files, room)"
              @move-photo="(from, to) => movePhoto(form, entry.colour.id, from, to)"
              @remove-photo="(index) => entry.photos.splice(index, 1)"
              @dismiss="dismiss"
              @move="(to) => moveColour(form, position, to)"
              @remove="askToRemoveColour(entry.colour)"
            />
            <p class="note note--last">
              Pièces encore à vendre. Ne compte pas celles qui sont déjà commandées. 0 : la taille est épuisée.<br />
              Glisse les photos pour changer leur ordre. La première de la première couleur est la photo principale.
            </p>
          </div>
        </section>

        <section class="card" aria-labelledby="hoodie-textes">
          <h2 id="hoodie-textes" class="card__title">Les textes</h2>
          <AppTextArea v-model="form.summary" label="En bref" hint="Une ou deux phrases, sous le prix." :rows="2" :maxlength="LIMITS.summary" :error="errors.summary" />
          <AppTextArea v-model="form.description" label="Description et tissu" :rows="4" :maxlength="LIMITS.description" :error="errors.description" />
          <AppTextArea v-model="form.fit" label="Taille et coupe" :maxlength="LIMITS.fit" :error="errors.fit" />
          <AppTextArea v-model="form.care" label="Entretien" :maxlength="LIMITS.care" :error="errors.care" />
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <AppChoice v-model="form.status" class="status-choice" legend="Statut" :options="statusOptions" stacked />
          <p class="note">{{ form.status === 'live' ? 'Les clients peuvent le voir.' : 'Un brouillon est caché des clients.' }}</p>
          <p v-if="onlineSince" class="note">En ligne depuis le {{ onlineSince }}.</p>
        </section>

        <section class="card" aria-labelledby="hoodie-carte">
          <h2 id="hoodie-carte" class="card__title">Sur la boutique</h2>
          <TvProductCard
            :name="form.name.trim() || 'Nom du hoodie'"
            :price="cardPrice"
            :line="form.hasLine ? form.line.trim() : null"
            :photo="form.colours[0]?.photos[0]?.urls.medium ?? null"
          />
        </section>

        <button v-if="!isNew" class="link link--delete" type="button" @click="askToDelete">Supprimer ce hoodie</button>
      </div>
    </div>

    <ColoursPanel :open="panelOpen" :chosen="form.colours.map((entry) => entry.colour.id)" @close="panelOpen = false" @add="add" @corrected="showCorrected" />
    <ConfirmDialog
      :open="question !== null"
      :title="question?.title ?? ''"
      :text="question?.text"
      :confirm="question?.confirm ?? ''"
      @confirm="answer"
      @cancel="question = null"
    />
  </div>
</template>

<style scoped>
.head {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin: -28px 0 12px;
  padding: 20px 0 12px;
  background: var(--tv-page);
}

.head__words {
  min-width: 0;
}

.crumbs {
  margin-bottom: 4px;
  color: var(--tv-text-muted);
  font-size: 14px;
  overflow-wrap: anywhere;
}

.crumbs a {
  color: inherit;
  text-underline-offset: 4px;
}

.title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin: 0;
  font-size: var(--tv-size-page-title);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.save {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  max-width: 62%;
}

.save__button:disabled {
  opacity: 0.6;
  pointer-events: none;
}

.columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
  align-items: start;
}

.stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
}

.card__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}

.card__title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
}

.status-choice :deep(.field__label) {
  font-size: 17px;
}

.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.preview {
  padding: 16px;
  border-radius: var(--tv-radius);
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

.preview .note {
  margin-bottom: 10px;
}

.note {
  margin: 0;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.note--last {
  padding-top: 16px;
  border-top: 1px solid var(--tv-divider);
}

.link {
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 14px;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 5px;
  text-decoration-color: var(--tv-text-muted);
  cursor: pointer;
}

.link:hover {
  text-decoration-color: var(--tv-accent);
}

.link--delete {
  align-self: flex-start;
  min-height: 44px;
}

.hoodie__gone {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 20px;
}

/* The bar stays on the screen, so on a computer a long name takes one line; the field shows it whole */
@media (min-width: 901px) {
  .crumbs,
  .head__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .head__words {
    flex: 1;
  }

  .head__title {
    flex-wrap: nowrap;
  }

  .head__name {
    min-width: 0;
  }
}

/* Going to a field never leaves it under the bar, or under the phone's button */
.hoodie :deep([aria-invalid='true']),
.hoodie :deep([data-invalid]) {
  scroll-margin: 120px 0 180px;
}

/* On a phone: one column, and "Enregistrer" always at hand above the bottom bar */
@media (max-width: 900px) {
  .hoodie {
    padding-bottom: 80px;
  }

  .head {
    position: static;
    display: block;
    margin: 0 0 16px;
    padding: 0;
  }

  .save {
    position: fixed;
    right: 0;
    bottom: calc(64px + env(safe-area-inset-bottom));
    left: 0;
    z-index: 15;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    max-width: none;
    padding: 10px 16px;
    border-top: 1px solid var(--tv-divider);
    background: var(--tv-page);
  }

  .columns {
    grid-template-columns: minmax(0, 1fr);
  }

  .card {
    padding: 16px;
  }
}

@media (max-width: 560px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
