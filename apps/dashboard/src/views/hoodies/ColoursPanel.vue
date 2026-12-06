<script setup lang="ts">
import { colourInputSchema, type ColourDto, type ColourRef } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { computed, ref, useId, watch } from 'vue'
import AppField from '@/components/AppField.vue'
import AppMessage from '@/components/AppMessage.vue'
import SidePanel from '@/components/SidePanel.vue'
import { ApiError } from '@/lib/api'
import { deleteColour, listColours, saveColour } from '@/lib/hoodies'

/** The colours shared by all hoodies: choosing one for this hoodie, adding, correcting and removing them. */
const props = defineProps<{ open: boolean; chosen: string[] }>()
const emit = defineEmits<{ close: []; add: [colour: ColourRef]; corrected: [colour: ColourRef] }>()

const colours = ref<ColourDto[] | null>(null)
const message = ref('')

async function load() {
  colours.value = null
  message.value = ''
  editing.value = null
  try {
    colours.value = await listColours()
  } catch {
    message.value = "Les couleurs n'ont pas pu être chargées. Ferme ce panneau et réessaie."
  }
}

interface Editing {
  id?: string
  nameFr: string
  nameEn: string
  hex: string
}
const editing = ref<Editing | null>(null)
const errors = ref<Partial<Record<'nameFr' | 'nameEn' | 'hex', string>>>({})
const busy = ref(false)
const hexId = useId()
const isNew = computed(() => editing.value?.id === undefined)

function edit(colour?: ColourDto) {
  errors.value = {}
  message.value = ''
  editing.value = colour ? { id: colour.id, nameFr: colour.nameFr, nameEn: colour.nameEn, hex: colour.hex } : { nameFr: '', nameEn: '', hex: '#342B29' }
}

const refOf = ({ id, nameFr, nameEn, hex }: ColourDto): ColourRef => ({ id, nameFr, nameEn, hex })
const bodyOf = (error: unknown) => (error instanceof ApiError ? (error.body as { reason?: string; usedBy?: number } | undefined) : undefined)

async function save() {
  if (!editing.value || busy.value) return
  const { id, ...input } = editing.value
  const parsed = colourInputSchema.safeParse(input)
  errors.value = {}
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.value[issue.path[0] as 'nameFr'] ??= issue.message
    return
  }
  busy.value = true
  message.value = ''
  try {
    const saved = await saveColour(parsed.data, id)
    if (id) {
      colours.value = (colours.value ?? []).map((colour) => (colour.id === id ? saved : colour))
      editing.value = null
      emit('corrected', refOf(saved))
    } else {
      emit('add', refOf(saved))
    }
  } catch (error) {
    if (bodyOf(error)?.reason === 'taken') {
      errors.value = { nameFr: 'Cette couleur est déjà dans la liste.' }
      // Perhaps a colleague has just added it: show it when going back to the list
      colours.value = await listColours().catch(() => colours.value)
    } else message.value = "La couleur n'a pas pu être enregistrée. Vérifie ta connexion et réessaie."
  } finally {
    busy.value = false
  }
}

async function remove(colour: ColourDto) {
  message.value = ''
  try {
    await deleteColour(colour.id)
    colours.value = (colours.value ?? []).filter((one) => one.id !== colour.id)
  } catch (error) {
    const { reason, usedBy = 1 } = bodyOf(error) ?? {}
    if (error instanceof ApiError && error.status === 404) colours.value = (colours.value ?? []).filter((one) => one.id !== colour.id)
    else if (reason === 'used') message.value = `Cette couleur est utilisée par ${usedBy} ${usedBy > 1 ? 'hoodies' : 'hoodie'}.`
    else message.value = "La couleur n'a pas pu être supprimée. Vérifie ta connexion et réessaie."
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) void load()
  },
)
</script>

<template>
  <SidePanel :open="open" title="Couleurs" @close="emit('close')">
    <AppMessage v-if="message" class="shades__message" kind="error">{{ message }}</AppMessage>

    <div v-if="editing" class="editor">
      <AppField v-model="editing.nameFr" label="Nom en français" :maxlength="30" :error="errors.nameFr" />
      <AppField v-model="editing.nameEn" label="Nom en anglais" hint="Pour la boutique en anglais." :maxlength="30" :error="errors.nameEn" />
      <div class="field">
        <label class="field__label" :for="hexId">Couleur</label>
        <input :id="hexId" v-model="editing.hex" class="editor__hex" type="color" />
      </div>
      <div class="editor__buttons">
        <TvButton variant="secondary" size="md" @click="editing = null">Annuler</TvButton>
        <TvButton size="md" :disabled="busy" @click="save">{{ isNew ? 'Ajouter la couleur' : 'Corriger la couleur' }}</TvButton>
      </div>
      <p v-if="!isNew" class="shades__note">La correction s'applique à tous les hoodies de cette couleur.</p>
    </div>

    <template v-else-if="colours">
      <p v-if="colours.length === 0" class="shades__note">La liste est vide. Ajoute ta première couleur : elle servira à tous les hoodies.</p>
      <ul class="shades">
        <li v-for="colour in colours" :key="colour.id" class="shade">
          <span class="shade__swatch" :style="{ background: colour.hex }" aria-hidden="true" />
          <span class="shade__names">
            <b>{{ colour.nameFr }}</b>
            <span class="shade__note">{{ colour.nameEn }}</span>
          </span>
          <span v-if="chosen.includes(colour.id)" class="shade__note">Déjà sur ce hoodie</span>
          <TvButton v-else size="sm" @click="emit('add', refOf(colour))">Ajouter</TvButton>
          <span class="shade__actions">
            <button type="button" :aria-label="`Modifier ${colour.nameFr}`" @click="edit(colour)">Modifier</button>
            <button v-if="colour.usedBy === 0 && !chosen.includes(colour.id)" type="button" :aria-label="`Supprimer ${colour.nameFr}`" @click="remove(colour)">Supprimer</button>
          </span>
        </li>
      </ul>
      <TvButton variant="secondary" size="md" @click="edit()">
        <TvIcon name="plus" :size="20" />
        Nouvelle couleur
      </TvButton>
    </template>
  </SidePanel>
</template>

<style scoped>
.shades {
  margin: 0 0 20px;
  padding: 0;
  list-style: none;
}

.shades__message {
  margin-bottom: 16px;
}

.shades__note,
.shade__note {
  margin: 0 0 16px;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.shade {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 0 12px;
  align-items: center;
  padding: 12px 0 4px;
  border-bottom: 1px solid var(--tv-divider);
}

.shade__note {
  display: block;
  margin: 0;
}

.shade__swatch {
  width: 28px;
  height: 28px;
  border: 1px solid var(--tv-border);
  border-radius: 50%;
}

.shade__names {
  overflow-wrap: anywhere;
}

.shade__names b {
  font-weight: 600;
}

.shade__actions {
  display: flex;
  grid-column: 2 / -1;
  gap: 16px;
}

.shade__actions button {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 14px;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.editor__hex {
  width: 100%;
  height: 52px;
  padding: 4px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  cursor: pointer;
}

.editor__buttons {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
}
</style>
