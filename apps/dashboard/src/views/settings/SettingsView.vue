<script setup lang="ts">
import { GOVERNORATES, type Governorate } from '@tunivibe/schemas'
import { TvButton } from '@tunivibe/ui'
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import AppField from '@/components/AppField.vue'
import AppMessage from '@/components/AppMessage.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { ApiError } from '@/lib/api'
import { getSettings, saveSettings } from '@/lib/settings'
import { errorsOfIssues, newArea, newCompany, toDto, toForm, type SettingsForm } from '@/lib/settingsForm'
import { guardUnsavedWork } from '@/lib/unsavedWork'
import { useSessionStore } from '@/stores/session'
import '@/components/fields.css'

/**
 * Réglages (features/orders.md, the design's Admin-settings): the shop's details, the delivery areas,
 * the delivery companies, the return period and payment, saved at once.
 */
const router = useRouter()
const session = useSessionStore()
const id = useId()

const state = ref<'loading' | 'ready' | 'failed'>('loading')
const form = ref<SettingsForm | null>(null)
const baseline = ref('')
const errors = ref<Record<string, string>>({})
const notice = ref<'success' | 'incomplete' | 'failed' | null>(null)
const saving = ref(false)
const changed = computed(() => form.value !== null && JSON.stringify(form.value) !== baseline.value)

function start(settings: Parameters<typeof toForm>[0]) {
  form.value = toForm(settings)
  baseline.value = JSON.stringify(form.value)
}

async function load() {
  state.value = 'loading'
  try {
    start(await getSettings())
    state.value = 'ready'
  } catch {
    state.value = 'failed'
  }
}
onMounted(load)

async function save() {
  if (!form.value || saving.value) return
  notice.value = null
  const read = toDto(form.value)
  if ('errors' in read) {
    errors.value = read.errors
    notice.value = 'incomplete'
    return
  }
  errors.value = {}
  saving.value = true
  try {
    start(await saveSettings(read.dto))
    notice.value = 'success'
  } catch (error) {
    const issues = error instanceof ApiError && error.status === 400 ? (error.body as { issues?: { path: string; message: string }[] }).issues : undefined
    if (issues) {
      errors.value = errorsOfIssues(issues)
      notice.value = 'incomplete'
    } else notice.value = 'failed'
  } finally {
    saving.value = false
  }
}

const trackingHint = 'Avec {numero} à la place du numéro, par exemple https://exemple.tn/suivi/{numero}.'

const notices = {
  success: 'Réglages enregistrés.',
  incomplete: 'Il manque encore quelque chose : regarde les champs en rouge.',
  failed: "Les réglages n'ont pas pu être enregistrés. Vérifie ta connexion et réessaie.",
}

// ——— The governorates: each in one area at most
/** The area another governorate's box belongs to, other than this one */
function ownerOf(key: Governorate, index: number): string | null {
  const owner = form.value?.areas.find((area, place) => place !== index && area.governorates.includes(key))
  return owner ? owner.name || 'une autre zone' : null
}

// ——— Leaving with changes
const asking = ref<(() => Promise<unknown>) | null>(null)
let leaving = false
const mayLeave = () => leaving || state.value !== 'ready' || !session.member || !changed.value
function askToLeave(proceed: () => Promise<unknown>) {
  asking.value = proceed
}
async function leave() {
  const proceed = asking.value
  asking.value = null
  leaving = true
  await proceed?.()
}
const stopAsking = router.beforeEach((to) => {
  if (mayLeave() || to.path === '/reglages') return true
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
</script>

<template>
  <div class="settings">
    <div class="settings__head">
      <h1 class="settings__title">Réglages</h1>
      <div v-if="state === 'ready'" class="settings__save">
        <AppMessage v-if="notice" :kind="notice === 'success' ? 'success' : 'error'">{{ notices[notice] }}</AppMessage>
        <TvButton size="md" icon="check" :disabled="saving" @click="save">Enregistrer les modifications</TvButton>
      </div>
    </div>

    <AppMessage v-if="state === 'failed'" kind="error">
      Les réglages n'ont pas pu être chargés.
      <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
    </AppMessage>

    <template v-else-if="state === 'ready' && form">

    <section class="card" :aria-labelledby="`${id}-shop`">
      <h2 :id="`${id}-shop`" class="card__title">Boutique</h2>
      <div class="settings__pair">
        <AppField v-model="form.contactEmail" label="E-mail de contact" :error="errors.contactEmail" />
        <AppField v-model="form.contactPhone" label="Téléphone de contact" inputmode="numeric" :error="errors.contactPhone" />
      </div>
      <AppField v-model="form.instagram" label="Instagram" hint="Affiché dans le pied de page et sur la page d'accueil." :error="errors.instagram" />
    </section>

    <section class="card" :aria-labelledby="`${id}-delivery`">
      <h2 :id="`${id}-delivery`" class="card__title">Livraison</h2>
      <p class="note">Chaque gouvernorat est dans une zone au plus. Un gouvernorat sans zone, ou une zone sans prix, ne peut pas être livré.</p>
      <div v-for="(area, index) in form.areas" :key="area.key" class="settings__area">
        <div class="settings__area-fields">
          <AppField v-model="area.name" label="Nom de la zone" :maxlength="60" :error="errors[`areas.${index}.name`]" />
          <AppField v-model="area.daysFrom" label="Délai minimum (jours ouvrés)" inputmode="numeric" :maxlength="2" :error="errors[`areas.${index}.daysFrom`]" />
          <AppField v-model="area.daysTo" label="Délai maximum (jours ouvrés)" inputmode="numeric" :maxlength="2" :error="errors[`areas.${index}.daysTo`]" />
          <AppField v-model="area.price" label="Prix en TND" inputmode="decimal" placeholder="[Prix à définir]" :error="errors[`areas.${index}.price`]" />
        </div>
        <fieldset class="settings__governorates">
          <legend class="field__label">Gouvernorats</legend>
          <label v-for="one in GOVERNORATES" :key="one.key" class="settings__governorate">
            <input v-model="area.governorates" type="checkbox" :value="one.key" :disabled="ownerOf(one.key, index) !== null || undefined" />{{ one.nameFr }}<template v-if="ownerOf(one.key, index)"> ({{ ownerOf(one.key, index) }})</template>
          </label>
        </fieldset>
        <p v-if="errors[`areas.${index}.governorates`]" class="field__error">{{ errors[`areas.${index}.governorates`] }}</p>
        <TvButton class="settings__remove" variant="danger" size="sm" icon="trash" :aria-label="`Retirer la zone ${area.name || index + 1}`" @click="form.areas.splice(index, 1)">Retirer la zone</TvButton>
      </div>
      <TvButton class="settings__add" variant="secondary" size="sm" icon="plus" @click="form.areas.push(newArea())">Ajouter une zone</TvButton>
      <AppField
        v-model="form.freeDeliveryFrom"
        label="Livraison offerte dès (TND)"
        inputmode="decimal"
        hint="Laisse vide pour toujours facturer la livraison."
        :error="errors.freeDeliveryFrom"
      />
    </section>

    <section class="card" :aria-labelledby="`${id}-companies`">
      <h2 :id="`${id}-companies`" class="card__title">Transporteurs</h2>
      <p class="note">Ils apparaissent sur la page d'une commande, au moment de l'expédier. Un transporteur déjà utilisé est masqué, pas supprimé.</p>
      <div v-for="(company, index) in form.companies" :key="company.key" class="settings__company">
        <AppField v-model="company.name" label="Nom du transporteur" :maxlength="60" :error="errors[`companies.${index}.name`]" />
        <AppField
          v-model="company.trackingUrl"
          label="Lien de suivi (facultatif)"
          :hint="trackingHint"
          :error="errors[`companies.${index}.trackingUrl`]"
        />
        <label class="settings__hide"><input v-model="company.hidden" type="checkbox" /> Masquer</label>
        <TvButton class="settings__remove" variant="danger" size="sm" icon="trash" :aria-label="`Retirer le transporteur ${company.name || index + 1}`" @click="form.companies.splice(index, 1)">Retirer le transporteur</TvButton>
      </div>
      <TvButton class="settings__add" variant="secondary" size="sm" icon="plus" @click="form.companies.push(newCompany())">Ajouter un transporteur</TvButton>
    </section>

    <section class="card" :aria-labelledby="`${id}-returns`">
      <h2 :id="`${id}-returns`" class="card__title">Retours</h2>
      <AppField
        v-model="form.returnDays"
        label="Jours pour renvoyer un hoodie"
        inputmode="numeric"
        :maxlength="3"
        hint="Au moins 10 jours ouvrés, comme la loi le demande. Affiché sur les pages d'aide."
        :error="errors.returnDays"
      />
    </section>

    <section class="card" :aria-labelledby="`${id}-payment`">
      <h2 :id="`${id}-payment`" class="card__title">Paiement</h2>
      <p class="settings__payment"><b>Paiement à la livraison</b> Le livreur encaisse l'argent.</p>
    </section>
    </template>
  </div>

  <ConfirmDialog
    :open="asking !== null"
    title="Quitter sans enregistrer ?"
    text="Tes changements seront perdus."
    confirm="Quitter"
    @confirm="leave"
    @cancel="asking = null"
  />
</template>

<style scoped src="@/components/page.css"></style>

<style scoped>
/* The full width of the dashboard's content, as the other sections (AdminLayout) */
.settings {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.settings__head {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  padding: 16px 0;
  background: var(--tv-page);
}

.settings__title {
  margin: 0;
  font-size: var(--tv-size-page-title);
}

.settings__save {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
}

.settings__pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.settings__area,
.settings__company {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;
  border-top: 1px solid var(--tv-divider);
}

.settings__area-fields {
  display: grid;
  grid-template-columns: minmax(0, 2fr) repeat(3, minmax(0, 1fr));
  gap: 16px 12px;
}

/*
 * Each field's label, box and message share rows with the fields beside it, the labels at the
 * bottom of theirs: a label on two lines ("Délai minimum (jours ouvrés)") keeps every box level.
 */
.settings__area-fields > .field {
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
  row-gap: 6px;
}

.settings__area-fields :deep(.field__label) {
  align-self: end;
}

.settings__governorates {
  display: grid;
  /* Two per line even on a narrow phone: the longest name ("Sidi Bouzid") fits in 140px */
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 4px 12px;
  margin: 0;
  padding: 0;
  border: 0;
}

.settings__governorates legend {
  margin-bottom: 6px;
}

.settings__governorate,
.settings__hide {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-size: 14px;
}

.settings__governorate:has(input:disabled) {
  color: var(--tv-text-muted);
}

.settings__remove,
.settings__add {
  align-self: flex-start;
}

.settings__payment {
  margin: 0;
}

.settings__payment b {
  display: block;
}

@media (max-width: 719px) {
  .settings__area-fields {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}
</style>
