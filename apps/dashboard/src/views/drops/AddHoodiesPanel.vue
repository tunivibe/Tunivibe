<script setup lang="ts">
import type { ProductListItem } from '@tunivibe/schemas'
import { TvButton, TvIcon, TvTape } from '@tunivibe/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AppMessage from '@/components/AppMessage.vue'
import SidePanel from '@/components/SidePanel.vue'
import { listHoodies } from '@/lib/hoodies'
import HoodieStatus from '@/views/hoodies/HoodieStatus.vue'

/** The hoodies that can join a drop: several at once, and never one that is in another drop. */
const props = defineProps<{ open: boolean; dropId: string; chosen: string[] }>()
const emit = defineEmits<{ close: []; add: [hoodies: ProductListItem[]] }>()

const SEARCH_DELAY_MS = 300

const search = ref('')
const found = ref<ProductListItem[] | null>(null)
const page = ref(1)
const pages = ref(1)
const failed = ref(false)
/** In the order they were ticked; they stay ticked during another search */
const ticked = ref<ProductListItem[]>([])

let lastAsked = 0
async function load(wanted = 1) {
  const asked = ++lastAsked
  try {
    const list = await listHoodies({ search: search.value.trim(), page: wanted > 1 ? wanted : undefined })
    // An older, slower answer must not replace a newer one
    if (asked !== lastAsked) return
    const before = wanted > 1 ? (found.value ?? []) : []
    // A hoodie added meanwhile pushes the others to the next page
    found.value = [...before, ...list.items.filter((hoodie) => !before.some((one) => one.id === hoodie.id))]
    page.value = list.page
    pages.value = list.pages
    failed.value = false
  } catch {
    if (asked === lastAsked) failed.value = true
  }
}

let searchTimer: ReturnType<typeof setTimeout> | undefined
function searchSoon() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => void load(), SEARCH_DELAY_MS)
}
onBeforeUnmount(() => clearTimeout(searchTimer))

watch(
  () => props.open,
  (isOpen) => {
    clearTimeout(searchTimer)
    if (!isOpen) return
    search.value = ''
    found.value = null
    ticked.value = []
    void load()
  },
)

/** Why it can't be ticked. One just removed from this drop, and not saved yet, can come back. */
function taken(hoodie: ProductListItem): string {
  if (props.chosen.includes(hoodie.id)) return 'Déjà dans ce drop'
  return hoodie.drop && hoodie.drop.id !== props.dropId ? `Dans ${hoodie.drop.name}` : ''
}
const isTicked = (hoodie: ProductListItem) => ticked.value.some((one) => one.id === hoodie.id)
function tick(hoodie: ProductListItem) {
  ticked.value = isTicked(hoodie) ? ticked.value.filter((one) => one.id !== hoodie.id) : [...ticked.value, hoodie]
}
const addText = computed(() => {
  const count = ticked.value.length
  return count === 0 ? 'Ajouter' : `Ajouter ${count} ${count > 1 ? 'hoodies' : 'hoodie'}`
})
</script>

<template>
  <SidePanel :open="open" title="Ajouter des hoodies" @close="emit('close')">
    <div class="add">
      <div class="add__search">
        <TvIcon class="add__icon" name="search" :size="20" />
        <input v-model="search" class="add__input" type="search" aria-label="Chercher un hoodie" placeholder="Nom ou phrase" maxlength="80" @input="searchSoon" />
      </div>

      <AppMessage v-if="failed" kind="error">
        Les hoodies n'ont pas pu être chargés.
        <button class="add__link" type="button" @click="load()">Réessayer</button>
      </AppMessage>
      <template v-else-if="found">
        <p v-if="found.length === 0" class="add__note" role="status">
          {{ search.trim() ? 'Aucun hoodie ne correspond à ta recherche.' : "Aucun hoodie pour l'instant. Ajoute-les d'abord dans Hoodies." }}
        </p>
        <ul class="add__list">
          <li v-for="hoodie in found" :key="hoodie.id">
            <label class="choice" :class="{ 'choice--taken': taken(hoodie) }">
              <input class="choice__box" type="checkbox" :checked="isTicked(hoodie)" :disabled="taken(hoodie) !== ''" @change="tick(hoodie)" />
              <span class="choice__photo"><img v-if="hoodie.photo" :src="hoodie.photo.urls.small" alt="" loading="lazy" /></span>
              <span class="choice__words">
                <b class="choice__name">{{ hoodie.name }}</b>
                <TvTape v-if="hoodie.line" :text="hoodie.line" :size="16" />
                <span v-if="taken(hoodie)" class="add__note">{{ taken(hoodie) }}</span>
                <HoodieStatus v-else :status="hoodie.status" />
              </span>
            </label>
          </li>
        </ul>
        <TvButton v-if="page < pages" variant="secondary" size="sm" @click="load(page + 1)">Afficher plus</TvButton>
      </template>
    </div>
    <div class="add__foot">
      <TvButton class="add__button" size="md" :disabled="ticked.length === 0" @click="emit('add', ticked)">{{ addText }}</TvButton>
    </div>
  </SidePanel>
</template>

<style scoped>
.add {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  /* With a short list, the button is still at the bottom: the screen without the panel's title and the button */
  min-height: calc(100dvh - 182px);
}

.add__search {
  position: relative;
}

.add__icon {
  position: absolute;
  top: 12px;
  left: 12px;
  color: var(--tv-text-muted);
  pointer-events: none;
}

.add__input {
  width: 100%;
  min-height: 44px;
  padding: 0 12px 0 42px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  caret-color: var(--tv-accent);
}

.add__input::placeholder {
  color: var(--tv-text-muted);
  opacity: 1;
}

.add__note {
  margin: 0;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.add__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.add__link {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.choice {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-bottom: 1px solid var(--tv-divider);
  cursor: pointer;
}

.choice--taken {
  cursor: default;
}

.choice--taken .choice__photo,
.choice--taken .choice__name {
  opacity: 0.6;
}

.choice__box {
  flex: none;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--tv-text);
}

.choice__photo {
  flex: none;
  width: 40px;
  height: 52px;
  overflow: hidden;
  background: var(--tv-photo);
}

.choice__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.choice__words {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.choice__name {
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

/* Always at hand under the list */
.add__foot {
  position: sticky;
  bottom: 0;
  margin: 16px -24px -32px;
  padding: 12px 24px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--tv-divider);
  background: var(--tv-page);
}

.add__button {
  width: 100%;
}

.add__button:disabled {
  opacity: 0.5;
  pointer-events: none;
}

@media (max-width: 900px) {
  .add__input {
    font-size: 16px;
  }

  .add__foot {
    margin: 16px -16px -32px;
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  }
}
</style>
