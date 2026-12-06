<script setup lang="ts">
import { formatPrice, type Audience, type ProductList, type ShownStatus } from '@tunivibe/schemas'
import { TvButton, TvIcon, TvTape } from '@tunivibe/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import AppMessage from '@/components/AppMessage.vue'
import { audienceLabels, listHoodies, type HoodieQuery } from '@/lib/hoodies'
import HoodieStatus from './HoodieStatus.vue'
import StockBoxes from './StockBoxes.vue'

const SEARCH_DELAY_MS = 300
const audiences: Record<string, Audience> = { homme: 'men', femme: 'women', mixte: 'unisex' }
const statuses: Record<string, ShownStatus> = { 'en-ligne': 'live', brouillon: 'draft', epuise: 'soldOut' }

const route = useRoute()
const router = useRouter()

/** The search, the filters and the page live in the address, so going back finds the same list. */
const textOf = (value: LocationQueryValue | LocationQueryValue[] | undefined) => (typeof value === 'string' ? value : '')
const chosen = computed(() => {
  const { recherche, pour, statut, page } = route.query
  return {
    recherche: textOf(recherche),
    pour: textOf(pour) in audiences ? textOf(pour) : '',
    statut: textOf(statut) in statuses ? textOf(statut) : '',
    page: /^[1-9]\d{0,5}$/.test(textOf(page)) ? Number(textOf(page)) : 1,
  }
})
const isFiltered = computed(() => Boolean(chosen.value.recherche || chosen.value.pour || chosen.value.statut))

function show(change: Partial<typeof chosen.value>) {
  const { recherche, pour, statut, page } = { ...chosen.value, page: 1, ...change }
  void router.replace({
    query: { ...(recherche && { recherche }), ...(pour && { pour }), ...(statut && { statut }), ...(page > 1 && { page: String(page) }) },
  })
}

const search = ref(chosen.value.recherche)
let searchTimer: ReturnType<typeof setTimeout> | undefined
function stopTyping() {
  clearTimeout(searchTimer)
  searchTimer = undefined
}
function searchSoon() {
  stopTyping()
  searchTimer = setTimeout(() => {
    stopTyping()
    show({ recherche: search.value.trim() })
  }, SEARCH_DELAY_MS)
}
onBeforeUnmount(stopTyping)

// The address can change without the box (the menu, the back button), but never while someone types
watch(
  () => chosen.value.recherche,
  (text) => {
    if (searchTimer === undefined && text !== search.value.trim()) search.value = text
  },
)

function clearSearch() {
  stopTyping()
  search.value = ''
  show({ recherche: '', pour: '', statut: '' })
}

const list = ref<ProductList | null>(null)
const failed = ref(false)
let lastAsked = 0

async function load() {
  const asked = ++lastAsked
  const { recherche, pour, statut, page } = chosen.value
  const query: HoodieQuery = { search: recherche, audience: audiences[pour], status: statuses[statut], page: page > 1 ? page : undefined }
  try {
    const found = await listHoodies(query)
    // An older, slower answer must not replace a newer one
    if (asked !== lastAsked) return
    list.value = found
    failed.value = false
  } catch {
    if (asked === lastAsked) failed.value = true
  }
}

watch(
  () => JSON.stringify(chosen.value),
  () => void load(),
  { immediate: true },
)
</script>

<template>
  <div class="hoodies">
    <header class="hoodies__top">
      <h1 class="hoodies__title">Hoodies</h1>
      <TvButton :as="RouterLink" to="/hoodies/nouveau" size="md">
        <TvIcon name="plus" :size="20" />
        Ajouter un hoodie
      </TvButton>
    </header>

    <AppMessage v-if="failed" kind="error">
      La liste n'a pas pu être chargée.
      <button class="link" type="button" @click="load">Réessayer</button>
    </AppMessage>

    <div v-else-if="list && list.total === 0 && !isFiltered" class="empty">
      <TvIcon name="hoodies" :size="36" />
      <b class="empty__title">Aucun hoodie pour l'instant.</b>
      <p class="empty__text">Ajoute le premier : tu peux l'enregistrer en brouillon et le compléter plus tard.</p>
    </div>

    <template v-else-if="list">
      <div class="filters" role="search">
        <div class="filters__search">
          <TvIcon class="filters__icon" name="search" :size="20" />
          <input v-model="search" class="control filters__input" type="search" aria-label="Chercher un hoodie" placeholder="Nom ou phrase" maxlength="80" @input="searchSoon" />
        </div>
        <select class="control" aria-label="Pour" :value="chosen.pour" @change="show({ pour: ($event.target as HTMLSelectElement).value })">
          <option value="">Homme, femme et mixte</option>
          <option v-for="(audience, word) in audiences" :key="word" :value="word">{{ audienceLabels[audience] }}</option>
        </select>
        <select class="control" aria-label="Statut" :value="chosen.statut" @change="show({ statut: ($event.target as HTMLSelectElement).value })">
          <option value="">Tous les statuts</option>
          <option value="en-ligne">En ligne</option>
          <option value="brouillon">Brouillon</option>
          <option value="epuise">Épuisé</option>
        </select>
      </div>

      <div v-if="list.items.length === 0" class="empty">
        <b class="empty__title">Aucun hoodie ne correspond à ta recherche.</b>
        <TvButton variant="secondary" size="md" @click="clearSearch">Effacer la recherche</TvButton>
      </div>

      <template v-else>
        <table class="table">
          <thead>
            <tr>
              <th scope="col">Hoodie</th>
              <th scope="col">Pour</th>
              <th scope="col">Prix</th>
              <th scope="col">Stock par taille</th>
              <th scope="col">Statut</th>
              <th scope="col"><span class="visually-hidden">Modifier</span></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="hoodie in list.items" :key="hoodie.id">
              <td class="table__hoodie">
                <RouterLink class="hoodie" :to="`/hoodies/${hoodie.id}`">
                  <span class="hoodie__photo">
                    <img v-if="hoodie.photo" :src="hoodie.photo.urls.small" alt="" loading="lazy" />
                  </span>
                  <span class="hoodie__words">
                    <b class="hoodie__name">{{ hoodie.name }}</b>
                    <TvTape v-if="hoodie.line" :text="hoodie.line" />
                    <span v-else class="muted">Sans phrase</span>
                  </span>
                </RouterLink>
              </td>
              <td class="table__audience muted">{{ audienceLabels[hoodie.audience] }}</td>
              <td class="table__price">{{ hoodie.priceMillimes === null ? '' : formatPrice(hoodie.priceMillimes) }}</td>
              <td class="table__stock"><StockBoxes :stock="hoodie.stock" /></td>
              <td class="table__status"><HoodieStatus :status="hoodie.status" /></td>
              <td class="table__edit"><RouterLink class="link" :to="`/hoodies/${hoodie.id}`" :aria-label="`Modifier ${hoodie.name}`">Modifier</RouterLink></td>
            </tr>
          </tbody>
        </table>
        <p class="legend">Orange : il reste 3 pièces ou moins dans au moins une couleur. Barré : épuisé.</p>

        <nav v-if="list.pages > 1" class="pages" aria-label="Pages">
          <span class="muted">Page {{ list.page }} sur {{ list.pages }} · {{ list.total }} hoodies</span>
          <span class="pages__buttons">
            <TvButton variant="secondary" size="sm" :disabled="list.page <= 1" @click="show({ page: list.page - 1 })">Précédent</TvButton>
            <TvButton variant="secondary" size="sm" :disabled="list.page >= list.pages" @click="show({ page: list.page + 1 })">Suivant</TvButton>
          </span>
        </nav>
      </template>
    </template>
  </div>
</template>

<style scoped>
.hoodies__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  min-height: 44px;
  margin-bottom: 24px;
}

.hoodies__title {
  margin: 0;
  font-size: var(--tv-size-page-title);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
}

.muted,
.legend {
  color: var(--tv-text-muted);
  font-size: 14px;
}

.legend {
  margin: 14px 0 0;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.filters__search {
  position: relative;
  flex: 1 1 280px;
  max-width: 420px;
}

.filters__icon {
  position: absolute;
  top: 12px;
  left: 12px;
  color: var(--tv-text-muted);
  pointer-events: none;
}

.control {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  caret-color: var(--tv-accent);
}

.filters__input {
  width: 100%;
  padding-left: 42px;
}

.filters__input::placeholder {
  color: var(--tv-text-muted);
  opacity: 1;
}

.table {
  width: 100%;
  border-collapse: collapse;
}

.table th {
  padding: 0 12px 10px;
  border-bottom: 1px solid var(--tv-border);
  color: var(--tv-text-muted);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.table td {
  padding: 14px 12px;
  border-bottom: 1px solid var(--tv-divider);
}

.table th:first-child,
.table td:first-child {
  padding-left: 0;
}

.table th:last-child,
.table td:last-child {
  padding-right: 0;
  text-align: right;
}

.table__price {
  font-weight: 600;
  white-space: nowrap;
}

.hoodie {
  display: flex;
  align-items: center;
  gap: 14px;
  color: inherit;
  text-decoration: none;
}

.hoodie__photo {
  flex: none;
  width: 40px;
  height: 52px;
  overflow: hidden;
  background: var(--tv-photo);
}

.hoodie__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.hoodie__words {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.hoodie__name {
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.link {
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

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 96px 24px;
  border: 1px dashed var(--tv-border);
  border-radius: var(--tv-radius);
  text-align: center;
}

.empty__title {
  font-size: 20px;
  font-weight: 600;
}

.empty__text {
  max-width: 44ch;
  margin: 0;
  color: var(--tv-text-muted);
}

.pages {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-top: 16px;
}

.pages__buttons {
  display: flex;
  gap: 8px;
}

.pages__buttons :disabled {
  opacity: 0.5;
  pointer-events: none;
}

/* On a phone: one card per hoodie, with its photo, name, status, line and stock */
@media (max-width: 900px) {
  .control {
    flex: 1 1 140px;
    min-width: 0;
    font-size: 16px;
  }

  .filters__search {
    flex-basis: 100%;
    max-width: none;
  }

  .table,
  .table tbody {
    display: block;
  }

  .table thead,
  .table .table__audience,
  .table .table__price,
  .table .table__edit {
    display: none;
  }

  .table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 10px 12px;
    align-items: start;
    padding: 14px 0;
    border-bottom: 1px solid var(--tv-divider);
  }

  .table td {
    padding: 0;
    border: 0;
  }

  .table .table__status {
    grid-row: 1;
    grid-column: 2;
    padding-top: 4px;
  }

  .table .table__stock {
    grid-column: 1 / -1;
  }

  .empty {
    padding: 56px 16px;
  }
}
</style>
