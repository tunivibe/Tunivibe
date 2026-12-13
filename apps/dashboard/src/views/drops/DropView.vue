<script setup lang="ts">
import { DROP_LIMITS, type DropConflict, type DropListItem, type ProductListItem } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import AppField from '@/components/AppField.vue'
import AppMessage from '@/components/AppMessage.vue'
import AppSwitch from '@/components/AppSwitch.vue'
import AppTextArea from '@/components/AppTextArea.vue'
import SavedPage from '@/components/SavedPage.vue'
import {
  addHoodies,
  afterDropSave,
  afterRelease,
  chooseDay,
  chooseHour,
  dropBodyOf,
  dropErrorsOf,
  dropFormOf,
  hasComeOut,
  isDropChanged,
  moveHoodie,
  newDropForm,
  onHome,
  questionToAdd,
  questionToHide,
  questionToRelease,
  questionToRemove,
  releaseSentence,
  removeHoodie,
  warningsOf,
} from '@/lib/dropForm'
import { createDrop, deleteDrop, dropConflictOf, getDrop, listDrops, updateDrop } from '@/lib/drops'
import { useNow } from '@/lib/useNow'
import { useSavedForm, type Question } from '@/lib/useSavedForm'
import AddHoodiesPanel from './AddHoodiesPanel.vue'
import DropHoodies from './DropHoodies.vue'
import DropStatus from './DropStatus.vue'
import ReleaseFields from './ReleaseFields.vue'

// ——— Saving

const saved = useSavedForm({
  routes: { list: '/drops', create: 'drop-nouveau', edit: 'drop' },
  newForm: newDropForm,
  formOf: dropFormOf,
  isChanged: isDropChanged,
  errorsOf: (form, base) => dropErrorsOf(form, base, new Date()),
  afterSave: afterDropSave,
  versionAfter: (_form, base) => (base ? base.version + 1 : 1),
  get: getDrop,
  send: (form, base, saveId) => (base ? updateDrop(form.id, dropBodyOf(form, base, saveId)) : createDrop(dropBodyOf(form, null, saveId))),
  remove: deleteDrop,
  conflictOf: dropConflictOf,
  explain,
  lookAgain: (before, found) => (hasComeOut(before, found) ? 'out' : null),
  askFirst: askToRelease,
  // The notes about hoodies that were put back have been read by the next save
  onForget: () => {
    form.value.putBack = []
  },
})
const { form, base, isNew, errors, serverErrors, question, askToDelete } = saved

const hoodieKey = (id: string) => `hoodie.${id}`
const refuse = (messages: Record<string, string>) => {
  serverErrors.value = messages
  return 'notSaved' as const
}

async function explain(conflict: DropConflict): Promise<'notSaved' | 'out' | 'changed' | 'failed' | null> {
  switch (conflict.reason) {
    case 'taken':
      return refuse({ name: 'Un drop porte déjà ce nom.' })
    case 'sameTime':
      return refuse({ releaseAt: `${conflict.drop} sort déjà à cette heure.` })
    case 'missing':
      return refuse(Object.fromEntries(conflict.productIds.map((id) => [hoodieKey(id), 'Ce hoodie a été supprimé. Retire-le de la liste.'])))
    case 'elsewhere':
      return refuse(Object.fromEntries(conflict.hoodies.map(({ id, drop }) => [hoodieKey(id), `Ce hoodie est maintenant dans ${drop}. Retire-le de la liste.`])))
    case 'onSale':
      askToHide(conflict.productIds)
      return null
    case 'out':
      return takeRelease()
    default:
      return 'changed'
  }
}

/** A colleague put these on sale since they were chosen: the question of the panel, asked when saving. */
function askToHide(ids: string[]) {
  const { title, text, confirm, hides } = questionToHide(form.value.hoodies.filter((hoodie) => ids.includes(hoodie.id)))
  question.value = {
    title,
    text,
    confirm,
    act: () => {
      form.value.hides.push(...hides)
      return saved.save()
    },
  }
}

/** The time may have passed since the hoodies were chosen: this save would bring the drop out at once. */
function askToRelease(): Question | null {
  const asked = questionToRelease(form.value, base.value, others.value, new Date())
  if (!asked) return null
  return {
    title: asked.title,
    confirm: asked.confirm,
    act: () => {
      form.value.releases = true
      return saved.save()
    },
  }
}

/** The drop came out while the page was open. The same changes now mean something else, so the person looks at them again. */
async function takeRelease(): Promise<'out' | 'changed' | 'failed'> {
  const found = await getDrop(form.value.id).catch(() => null)
  if (!found) return 'failed'
  if (found.version !== base.value?.version) return 'changed'
  form.value = afterRelease(form.value, found)
  base.value = found
  return 'out'
}

const words = { gone: "Ce drop n'existe plus.", seeAll: 'Voir les drops', failed: "Ce drop n'a pas pu être chargé." }
const notices = {
  notSaved: "Rien n'est enregistré : regarde ce qui est en rouge.",
  out: 'Le drop est sorti pendant ce temps. Vérifie tes changements, puis enregistre à nouveau.',
  changed: "Quelqu'un a modifié ce drop pendant ce temps. Recharge la page pour voir sa version ; tes changements non enregistrés seront perdus.",
  notDeleted: "Le drop n'a pas pu être supprimé. Vérifie ta connexion et réessaie.",
}

// What the API refused is forgotten as soon as it is changed
watch(
  () => form.value.name,
  () => delete serverErrors.value.name,
)
watch(
  () => [form.value.day, form.value.hour],
  () => delete serverErrors.value.releaseAt,
)

// ——— What the page shows

const title = computed(() => base.value?.name ?? 'Nouveau drop')
const isOut = computed(() => base.value?.outAt != null)
const now = useNow()
const sentence = computed(() => releaseSentence(form.value, base.value, others.value, now.value))
const warnings = computed(() => warningsOf(form.value, base.value, now.value))
const hoodieErrors = computed(() => Object.fromEntries(form.value.hoodies.map(({ id }) => [id, errors.value[hoodieKey(id)]])))

/** The other drops, only to name them in the sentences: the one that ends, or comes back */
const others = ref<DropListItem[]>([])
watch([saved.state, base], async ([state]) => {
  if (state === 'ready') others.value = await listDrops().catch(() => others.value)
})

// ——— Its hoodies

const panelOpen = ref(false)
const block = useTemplateRef<HTMLElement>('block')

function add(hoodies: ProductListItem[]) {
  const asked = questionToAdd(form.value, base.value, hoodies, others.value, new Date())
  const act = () => {
    addHoodies(form.value, hoodies, asked?.hides)
    if (asked?.releases) form.value.releases = true
    panelOpen.value = false
  }
  if (asked) question.value = { title: asked.title, text: asked.text, confirm: asked.confirm, act }
  else act()
}

function remove(hoodie: ProductListItem) {
  const key = hoodieKey(hoodie.id)
  const act = async () => {
    removeHoodie(form.value, hoodie.id)
    delete serverErrors.value[key]
    // Its button is gone with it: the focus goes to the title of the list
    await nextTick()
    block.value?.focus()
  }
  // A hoodie that can't stay goes without a question
  const asked = serverErrors.value[key] ? null : questionToRemove(form.value, base.value, hoodie, others.value)
  if (asked) question.value = { ...asked, confirm: 'Retirer', act }
  else void act()
}

const askToDeleteDrop = () => askToDelete(`Supprimer ${title.value} ?`, 'Ses hoodies sont gardés et repassent en brouillon.')
</script>

<template>
  <SavedPage name="drop" :saved="saved" :title="title" :list="{ label: 'Drops', to: '/drops' }" :words="words" :notices="notices">
    <template v-if="base" #status><DropStatus :status="base.status" /></template>

    <template #main>
      <section class="card card--essential" aria-labelledby="drop-essentiel">
        <h2 id="drop-essentiel" class="card__title">L'essentiel</h2>
        <AppField v-model="form.name" label="Nom" :hint="errors.name ? undefined : 'Par exemple Drop 002.'" :maxlength="DROP_LIMITS.name" :error="errors.name" />
        <div class="pair">
          <AppTextArea v-model="form.introFr" label="Une phrase sur ce drop" hint="Pour la page d'accueil. Facultatif." :rows="2" :maxlength="DROP_LIMITS.intro" :error="errors.introFr" />
          <AppTextArea v-model="form.introEn" label="En anglais" hint="Sans elle, la phrase en français est montrée." :rows="2" :maxlength="DROP_LIMITS.intro" :error="errors.introEn" />
        </div>
      </section>

      <section class="card card--hoodies" aria-labelledby="drop-hoodies">
        <div class="card__head">
          <h2 id="drop-hoodies" ref="block" class="card__title" tabindex="-1">Les hoodies</h2>
          <TvButton variant="secondary" size="sm" @click="panelOpen = true">
            <TvIcon name="plus" :size="18" />
            Ajouter des hoodies
          </TvButton>
        </div>
        <div v-if="warnings.length" class="warnings">
          <AppMessage v-for="warning in warnings" :key="warning" kind="warning">{{ warning }}</AppMessage>
        </div>
        <p v-if="form.hoodies.length === 0" class="note">Ajoute les hoodies qui sortent ensemble. Chacun n'est que dans un seul drop.</p>
        <DropHoodies
          v-else
          :hoodies="form.hoodies"
          :home="onHome(form)"
          :is-out="isOut"
          :errors="hoodieErrors"
          :put-back="form.putBack"
          @move="(from, to) => moveHoodie(form, from, to)"
          @remove="remove"
        />
        <p v-if="form.hoodies.length" class="note note--last">Glisse les hoodies pour changer leur ordre. Les quatre premiers en ligne sont sur la page d'accueil.</p>
        <p v-if="isOut" class="note">Le drop est sorti : un hoodie en ligne ajouté ici est en vente dès l'enregistrement.</p>
      </section>
    </template>

    <template #side>
      <section class="card card--release" aria-labelledby="drop-sortie">
        <h2 id="drop-sortie" class="card__title">La sortie</h2>
        <ReleaseFields
          :day="form.day"
          :hour="form.hour"
          :sentence="sentence"
          :error="errors.releaseAt"
          :fixed="isOut"
          @unreadable="form.unreadable = $event"
          @day="chooseDay(form, $event, form.unreadable)"
          @hour="chooseHour(form, $event)"
        />
      </section>

      <section v-if="!isOut" class="card card--announce" aria-label="L'annonce">
        <AppSwitch v-model="form.announced" label="Annoncer ce drop" />
        <p v-if="errors.announced" class="field__error" tabindex="-1" data-invalid>{{ errors.announced }}</p>
        <p class="note">La boutique montre son nom, sa phrase et le temps qu'il reste. Pas les hoodies.</p>
      </section>

      <TvButton v-if="!isNew && !isOut" class="delete-button" variant="danger" size="sm" icon="trash" @click="askToDeleteDrop">Supprimer ce drop</TvButton>
    </template>

    <template #after>
      <AddHoodiesPanel :open="panelOpen" :drop-id="form.id" :chosen="form.hoodies.map((hoodie) => hoodie.id)" @close="panelOpen = false" @add="add" />
    </template>
  </SavedPage>
</template>

<style scoped src="@/components/page.css"></style>

<style scoped>
.warnings {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.card__title:focus {
  outline: none;
}

/* On a phone, the release comes before the hoodies: it is what the team checks on the day */
@media (max-width: 900px) {
  .drop :deep(.columns) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .drop :deep(.stack) {
    display: contents;
  }

  .card--hoodies {
    order: 1;
  }

  .link--delete {
    order: 2;
  }
}
</style>
