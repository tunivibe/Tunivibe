<script setup lang="ts">
import { AUDIENCES, formatPrice, LIMITS, parsePrice, SIZES, type ColourRef, type SaveConflict, type ShownStatus, type Size } from '@tunivibe/schemas'
import { TvButton, TvIcon, TvProductCard, TvTape } from '@tunivibe/ui'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppChoice from '@/components/AppChoice.vue'
import AppField from '@/components/AppField.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppTextArea from '@/components/AppTextArea.vue'
import SavedPage from '@/components/SavedPage.vue'
import { releaseWords } from '@/lib/drops'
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
  removeColour,
  stockKey,
  stockLeft,
  toggleSize,
} from '@/lib/hoodieForm'
import { audienceLabels, conflictOf, createHoodie, deleteHoodie, getHoodie, sizeLabel, updateHoodie } from '@/lib/hoodies'
import { useNow } from '@/lib/useNow'
import { usePhotoUploads } from '@/lib/usePhotoUploads'
import { useSavedForm } from '@/lib/useSavedForm'
import ColourBlock from './ColourBlock.vue'
import ColoursPanel from './ColoursPanel.vue'
import HoodieStatus from './HoodieStatus.vue'

const audienceOptions = AUDIENCES.map((value) => ({ value, label: audienceLabels[value] }))
const sizeOptions = SIZES.map((value) => ({ value, label: sizeLabel(value) }))
const statusOptions = [
  { value: 'live' as const, label: 'En ligne' },
  { value: 'draft' as const, label: 'Brouillon' },
]

// ——— Saving

const missingPhotos = ref<string[]>([])

const saved = useSavedForm({
  routes: { list: '/hoodies', create: 'hoodie-nouveau', edit: 'hoodie' },
  newForm,
  formOf,
  isChanged,
  errorsOf,
  afterSave,
  // A save of stock numbers only doesn't change the version
  versionAfter: (form, base) => (base ? base.version + (isStockOnly(form, base) ? 0 : 1) : 1),
  get: getHoodie,
  send: (form, base, saveId) => (base ? updateHoodie(form.id, bodyOf(form, base, saveId)) : createHoodie(bodyOf(form, null, saveId))),
  remove: deleteHoodie,
  conflictOf,
  explain,
  isBusy: () => sending.value,
  onForget: () => {
    missingPhotos.value = []
    forgetRefused()
  },
})
const { form, base, isNew, errors, serverErrors, question, askToDelete } = saved

// The colours and sizes that orders in progress still need (features/orders.md)
const stillOrdered = ref('')

function explain(conflict: SaveConflict): 'stock' | 'missing' | 'ordersInProgress' | 'ordered' | null {
  if (conflict.reason === 'ordered') return 'ordered'
  if (conflict.reason === 'ordersInProgress') {
    const colours = conflict.colourIds.map((id) => form.value.colours.find((entry) => entry.colour.id === id)?.colour.nameFr ?? '')
    stillOrdered.value = [...colours, ...conflict.sizes.map((size) => `taille ${sizeLabel(size)}`)].filter(Boolean).join(' · ')
    return 'ordersInProgress'
  }
  if (conflict.reason === 'stock') {
    const { base: next, messages } = applyStockConflict(form.value, base.value, conflict.current)
    base.value = next
    serverErrors.value = messages
    return 'stock'
  }
  if (conflict.reason === 'missing') {
    missingPhotos.value = conflict.photoIds
    serverErrors.value = Object.fromEntries(
      conflict.colourIds.map((id) => [`colour.${id}`, 'Cette couleur a été supprimée de la liste. Retire-la ou crée-la à nouveau.']),
    )
    return 'missing'
  }
  return null
}

const { uploads, sending, send: sendPhotos, dismiss, forget, forgetRefused } = usePhotoUploads((colourId, photo) => {
  form.value.colours.find((entry) => entry.colour.id === colourId)?.photos.push(photo)
})

const words = { gone: "Ce hoodie n'existe plus.", seeAll: 'Voir les hoodies', failed: "Ce hoodie n'a pas pu être chargé." }
const notices = computed(() => ({
  ordered: 'Ce hoodie a été commandé : tu peux le passer en Brouillon, pas le supprimer.',
  ordersInProgress: `Des commandes en cours ont ${stillOrdered.value} : tu pourras les retirer quand elles seront terminées.`,
  stock: "Rien n'est enregistré : le stock a changé pendant ce temps.",
  missing: "Rien n'est enregistré : une photo ou une couleur n'existe plus.",
  changed: "Quelqu'un a modifié ce hoodie pendant ce temps. Recharge la page pour voir sa version ; tes changements non enregistrés seront perdus.",
  notDeleted: "Le hoodie n'a pas pu être supprimé. Vérifie ta connexion et réessaie.",
}))

// ——— What the page shows

const title = computed(() => base.value?.name ?? 'Nouveau hoodie')
const now = useNow()
const drop = computed(() => base.value?.drop ?? null)
/** The time of the drop has come since the page was opened. With this hoodie online, the drop is then out. */
const hasPassed = computed(() => drop.value?.state === 'planned' && drop.value.releaseAt !== null && new Date(drop.value.releaseAt) <= now.value)
const isOut = computed(() => drop.value?.state === 'out' || (hasPassed.value && base.value?.status === 'live'))
const shownStatus = computed<ShownStatus>(() => {
  if (!base.value || base.value.status === 'draft') return 'draft'
  if (drop.value && !isOut.value) return 'ready'
  return base.value.colours.some((entry) => Object.values(entry.stock).some((pieces) => pieces > 0)) ? 'live' : 'soldOut'
})
const onlineSince = computed(() => {
  // Online before it joined its drop, a hoodie is hidden again until the release
  const date = shownStatus.value === 'ready' ? null : base.value?.firstLiveAt
  return date ? new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Tunis' }) : ''
})
/** What the chosen status means for customers; a drop "En attente" comes out as soon as one of its hoodies is online. */
const statusNote = computed(() => {
  if (form.value.status === 'draft') return 'Un brouillon est caché des clients.'
  if (!drop.value || isOut.value) return 'Les clients peuvent le voir.'
  if (drop.value.state === 'waiting') return `${drop.value.name} sortira dès l'enregistrement.`
  if (hasPassed.value) return `L'heure de ${drop.value.name} est passée : ce hoodie sera en vente dès l'enregistrement.`
  return "Caché jusqu'à la sortie du drop."
})
const releaseText = computed(() => (drop.value?.releaseAt ? releaseWords(drop.value.releaseAt, now.value) : "sans date pour l'instant"))
const cardPrice = computed(() => {
  const millimes = parsePrice(form.value.price)
  return millimes === null ? '' : formatPrice(millimes)
})

// ——— Asking first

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

const askToDeleteHoodie = () => askToDelete(`Supprimer ${title.value} ?`, "Ses photos et son stock seront effacés. C'est définitif.")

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
</script>

<template>
  <SavedPage name="hoodie" :saved="saved" :title="title" :list="{ label: 'Hoodies', to: '/hoodies' }" :words="words" :notices="notices" :busy="sending">
    <template v-if="!isNew" #status><HoodieStatus :status="shownStatus" /></template>

    <template #main>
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
            :to-send="base?.colours.find((one) => one.colour.id === entry.colour.id)?.toSend"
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
    </template>

    <template #side>
      <section class="card">
        <AppChoice v-model="form.status" class="status-choice" legend="Statut" :options="statusOptions" stacked />
        <p class="note status-note">{{ statusNote }}</p>
        <p v-if="onlineSince" class="note">En ligne depuis le {{ onlineSince }}.</p>
      </section>

      <section class="card" aria-labelledby="hoodie-drop">
        <h2 id="hoodie-drop" class="card__title">Drop</h2>
        <p v-if="!drop" class="note">Aucun drop. Il est en vente dès qu'il est en ligne.</p>
        <p v-else-if="drop.state === 'planned' && !isOut" class="note">Sort avec <RouterLink class="inline" :to="`/drops/${drop.id}`">{{ drop.name }}</RouterLink>, {{ releaseText }}.</p>
        <p v-else-if="drop.state === 'waiting'" class="note">L'heure de <RouterLink class="inline" :to="`/drops/${drop.id}`">{{ drop.name }}</RouterLink> est passée. Il sortira dès qu'un de ses hoodies sera en ligne.</p>
        <p v-else-if="shownStatus === 'draft'" class="note">Dans <RouterLink class="inline" :to="`/drops/${drop.id}`">{{ drop.name }}</RouterLink>, déjà sorti.</p>
        <p v-else class="note">Sorti avec <RouterLink class="inline" :to="`/drops/${drop.id}`">{{ drop.name }}</RouterLink>.</p>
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

      <TvButton v-if="!isNew" class="delete-button" variant="danger" size="sm" icon="trash" @click="askToDeleteHoodie">Supprimer ce hoodie</TvButton>
    </template>

    <template #after>
      <ColoursPanel :open="panelOpen" :chosen="form.colours.map((entry) => entry.colour.id)" @close="panelOpen = false" @add="add" @corrected="showCorrected" />
    </template>
  </SavedPage>
</template>

<style scoped src="@/components/page.css"></style>

<style scoped>
.inline {
  color: var(--tv-text);
  font-weight: 600;
  text-underline-offset: 4px;
  overflow-wrap: anywhere;
}

.status-choice :deep(.field__label) {
  font-size: 17px;
}

.preview {
  padding: 16px;
  border-radius: var(--tv-radius);
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

.preview .note {
  margin-bottom: 10px;
}
</style>
