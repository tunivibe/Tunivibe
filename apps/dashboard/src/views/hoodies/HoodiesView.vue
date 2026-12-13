<script setup lang="ts">
import { formatPrice, type Audience, type DropListItem, type ProductList, type ShownStatus } from '@tunivibe/schemas'
import { TvButton, TvIcon, TvTape } from '@tunivibe/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import AppMessage from '@/components/AppMessage.vue'
import { listDrops } from '@/lib/drops'
import { audienceLabels, listHoodies, statusLabels, type HoodieQuery } from '@/lib/hoodies'
import HoodieStatus from './HoodieStatus.vue'
import StockBoxes from './StockBoxes.vue'

const SEARCH_DELAY_MS = 300
const audiences: Record<string, Audience> = { homme: 'men', femme: 'women', mixte: 'unisex' }
const statuses: Record<string, ShownStatus> = { 'en-ligne': 'live', pret: 'ready', brouillon: 'draft', epuise: 'soldOut' }
const NO_DROP = 'sans'

const route = useRoute()
const router = useRouter()

/** The search, the filters and the page live in the address, so going back finds the same list. */
const textOf = (value: LocationQueryValue | LocationQueryValue[] | undefined) => (typeof value === 'string' ? value : '')
const chosen = computed(() => {
  const { recherche, pour, drop, statut, page } = route.query
  return {
    recherche: textOf(recherche),
    pour: textOf(pour) in audiences ? textOf(pour) : '',
    drop: textOf(drop) === NO_DROP || /^[0-9a-f-]{36}$/.test(textOf(drop)) ? textOf(drop) : '',
    statut: textOf(statut) in statuses ? textOf(statut) : '',
    page: /^[1-9]\d{0,5}$/.test(textOf(page)) ? Number(textOf(page)) : 1,
  }
})
const isFiltered = computed(() => Boolean(chosen.value.recherche || chosen.value.pour || chosen.value.drop || chosen.value.statut))

function show(change: Partial<typeof chosen.value>) {
  const { recherche, pour, drop, statut, page } = { ...chosen.value, page: 1, ...change }
  void router.replace({
    query: {
      ...(recherche && { recherche }),
      ...(pour && { pour }),
      ...(drop && { drop }),
      ...(statut && { statut }),
      ...(page > 1 && { page: String(page) }),
    },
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
  show({ recherche: '', pour: '', drop: '', statut: '' })
}

const list = ref<ProductList | null>(null)
const failed = ref(false)
let lastAsked = 0

async function load() {
  const asked = ++lastAsked
  const { recherche, pour, drop, statut, page } = chosen.value
  const query: HoodieQuery = {
    search: recherche,
    audience: audiences[pour],
    status: statuses[statut],
    drop: drop === NO_DROP ? 'none' : drop,
    page: page > 1 ? page : undefined,
  }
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

/** Only for the filter: without them, the list of hoodies still works. */
const drops = ref<DropListItem[]>([])
listDrops().then(
  (found) => (drops.value = found),
  () => undefined,
)

watch(
  () => JSON.stringify(chosen.value),
  () => void load(),
  { immediate: true },
)
</script>

<template>
  <div class="hoodies">
    <header class="list__top">
      <h1 class="list__title">Hoodies</h1>
      <TvButton :as="RouterLink" to="/hoodies/nouveau" size="md">
        <TvIcon name="plus" :size="20" />
        Ajouter un hoodie
      </TvButton>
    </header>

    <AppMessage v-if="failed" kind="error">
      La liste n'a pas pu être chargée.
      <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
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
        <select class="control control--drop" aria-label="Drop" :value="chosen.drop" @change="show({ drop: ($event.target as HTMLSelectElement).value })">
          <option value="">Tous les drops</option>
          <option :value="NO_DROP">Sans drop</option>
          <option v-for="drop in drops" :key="drop.id" :value="drop.id">{{ drop.name }}</option>
        </select>
        <select class="control" aria-label="Statut" :value="chosen.statut" @change="show({ statut: ($event.target as HTMLSelectElement).value })">
          <option value="">Tous les statuts</option>
          <option v-for="(status, word) in statuses" :key="word" :value="word">{{ statusLabels[status] }}</option>
        </select>
      </div>

      <div v-if="list.items.length === 0" class="empty">
        <b class="empty__title">Aucun hoodie ne correspond à ta recherche.</b>
        <TvButton variant="secondary" size="md" icon="close" @click="clearSearch">Effacer la recherche</TvButton>
      </div>

      <template v-else>
        <table class="table">
          <thead>
            <tr>
              <th scope="col">Hoodie</th>
              <th scope="col">Pour</th>
              <th scope="col">Drop</th>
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
              <td class="table__drop muted">{{ hoodie.drop?.name }}</td>
              <td class="table__price">{{ hoodie.priceMillimes === null ? '' : formatPrice(hoodie.priceMillimes) }}</td>
              <td class="table__stock"><StockBoxes :stock="hoodie.stock" /></td>
              <td class="table__status"><HoodieStatus :status="hoodie.status" /></td>
              <td class="table__edit"><TvButton :as="RouterLink" :to="`/hoodies/${hoodie.id}`" variant="secondary" size="sm" icon="edit" :aria-label="`Modifier ${hoodie.name}`" title="Modifier" /></td>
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

<style scoped src="@/components/list.css"></style>

<style scoped>
.legend {
  margin: 14px 0 0;
  color: var(--tv-text-muted);
  font-size: 14px;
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
  background-color: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  caret-color: var(--tv-accent);
}

/* Room for the shared arrow (tokens.css) */
select.control {
  padding-right: 40px;
}

.filters__input {
  width: 100%;
  padding-left: 42px;
}

.filters__input::placeholder {
  color: var(--tv-text-muted);
  opacity: 1;
}

.control--drop {
  max-width: 240px;
}

.table__drop {
  max-width: 180px;
  overflow-wrap: anywhere;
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

/* Where there is room, the four usual sizes stay on one line */
@media (min-width: 1200px) {
  .table__stock {
    min-width: 240px;
  }
}

/* On a phone: one card per hoodie, with its photo, name, status, line and stock */
@media (max-width: 900px) {
  .control {
    flex: 1 1 140px;
    min-width: 0;
    max-width: none;
    font-size: 16px;
  }

  .filters__search {
    flex-basis: 100%;
    max-width: none;
  }

  .table .table__audience,
  .table .table__price {
    display: none;
  }

  .table .table__drop {
    grid-column: 1 / -1;
    max-width: none;
  }

  .table .table__drop:empty {
    display: none;
  }

  .table .table__stock {
    grid-column: 1 / -1;
  }
}
</style>
