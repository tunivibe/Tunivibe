<script setup lang="ts">
import { formatPhone, formatPrice, ORDER_LIMITS, tunisParts, type OrderList, type OrderListItem, type OrderPeriod, type OrderStatus } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import AppMessage from '@/components/AppMessage.vue'
import OrderStatusMark from '@/components/OrderStatus.vue'
import { ApiError } from '@/lib/api'
import { releaseDay, releaseHour } from '@/lib/drops'
import { exportOrders, listOrders, moveOrder, periods, tabs, type OrdersQuery } from '@/lib/orders'
import { storeUrl } from '@/layout/sections'

/**
 * The orders (features/orders.md, the design's Admin-orders, -phone and -empty): the tabs with their
 * counts, the search, the period, the pages; confirming several, their delivery slips, the export.
 */
const SEARCH_DELAY_MS = 300
const route = useRoute()
const router = useRouter()

/** The tab, the search, the period and the page live in the address, so going back finds the same list. */
const textOf = (value: LocationQueryValue | LocationQueryValue[] | undefined) => (typeof value === 'string' ? value : '')
const chosen = computed(() => {
  const { statut, q, periode, page } = route.query
  const tab = tabs.find((one) => one.word === textOf(statut)) ?? tabs[1]!
  const period = periods.find((one) => one.word && one.word === textOf(periode)) ?? periods[0]!
  return { tab, q: textOf(q), period, page: /^[1-9]\d{0,5}$/.test(textOf(page)) ? Number(textOf(page)) : 1 }
})
const query = computed<OrdersQuery>(() => ({ status: chosen.value.tab.status, q: chosen.value.q, period: chosen.value.period.period, page: chosen.value.page }))
const isFiltered = computed(() => Boolean(chosen.value.q || chosen.value.period.word))

function show(change: { status?: OrderStatus | 'all'; q?: string; period?: OrderPeriod; page?: number }) {
  const tab = tabs.find((one) => one.status === (change.status ?? chosen.value.tab.status))!
  const period = periods.find((one) => one.period === (change.period ?? chosen.value.period.period))!
  const q = change.q ?? chosen.value.q
  const page = change.page ?? 1
  void router.replace({
    query: {
      ...(tab.status !== 'toConfirm' && { statut: tab.word }),
      ...(period.word && { periode: period.word }),
      ...(q && { q }),
      ...(page > 1 && { page: String(page) }),
    },
  })
}

const search = ref(chosen.value.q)
let searchTimer: ReturnType<typeof setTimeout> | undefined
function stopTyping() {
  clearTimeout(searchTimer)
  searchTimer = undefined
}
function searchSoon() {
  stopTyping()
  searchTimer = setTimeout(() => {
    stopTyping()
    show({ q: search.value.trim() })
  }, SEARCH_DELAY_MS)
}
onBeforeUnmount(stopTyping)
watch(
  () => chosen.value.q,
  (text) => {
    if (searchTimer === undefined && text !== search.value.trim()) search.value = text
  },
)

function clearFilters() {
  stopTyping()
  search.value = ''
  show({ q: '', period: 'all' })
}

// ——— The list
/** The orders ticked, to confirm together or print their slips */
const selected = ref<string[]>([])
const list = ref<OrderList | null>(null)
const failed = ref(false)
let lastAsked = 0
async function load() {
  const asked = ++lastAsked
  try {
    const found = await listOrders(query.value)
    if (asked !== lastAsked) return
    list.value = found
    failed.value = false
  } catch {
    if (asked === lastAsked) failed.value = true
  }
}
watch(
  () => JSON.stringify(query.value),
  () => {
    selected.value = []
    void load()
  },
  { immediate: true },
)

const shown = computed(() => {
  if (!list.value || !list.value.total) return null
  const from = (list.value.page - 1) * ORDER_LIMITS.pageSize + 1
  return { from, to: Math.min(list.value.page * ORDER_LIMITS.pageSize, list.value.total), total: list.value.total }
})
const placed = (item: OrderListItem) => `${releaseDay(item.placedAt)} · ${releaseHour(item.placedAt)}`
const pieces = (count: number) => `${count} ${count > 1 ? 'hoodies' : 'hoodie'}`
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

// ——— Several orders at once (on a computer)
const selectedItems = computed(() => (list.value?.items ?? []).filter((item) => selected.value.includes(item.number)))
const allTicked = computed(() => Boolean(list.value?.items.length) && selectedItems.value.length === list.value!.items.length)
function tickAll(on: boolean) {
  selected.value = on ? (list.value?.items ?? []).map((item) => item.number) : []
}
const canConfirm = computed(() => selectedItems.value.length > 0 && selectedItems.value.every((item) => item.status === 'toConfirm'))
const confirming = ref(false)
/** "TV-1001, TV-1002 et TV-1003" */
const numbers = (list: string[]) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} et ${list.at(-1)}` : (list[0] ?? ''))
/** How many were confirmed, and the numbers of those that weren't */
const outcome = ref<{ confirmed: number; changed: string[]; failed: string[] } | null>(null)
async function confirmSelected() {
  if (confirming.value) return
  confirming.value = true
  const result = { confirmed: 0, changed: [] as string[], failed: [] as string[] }
  for (const item of selectedItems.value) {
    try {
      await moveOrder(item.number, 'confirm', 'toConfirm')
      result.confirmed += 1
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) result.changed.push(item.number)
      else result.failed.push(item.number)
    }
  }
  confirming.value = false
  outcome.value = result
  selected.value = []
  await load()
}
function printSlips() {
  window.open(`/commandes/bons?numeros=${selectedItems.value.map((item) => item.number).join(',')}`, '_blank')
}

// ——— The export: the orders the list shows, every page
const exporting = ref(false)
const exportFailed = ref(false)
async function exportList() {
  exporting.value = true
  exportFailed.value = false
  try {
    const file = await exportOrders(query.value)
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = `commandes-${tunisParts(new Date().toISOString()).day}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  } catch {
    exportFailed.value = true
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="orders">
    <header class="list__top">
      <h1 class="list__title">Commandes</h1>
      <TvButton v-if="list && list.counts.all" class="orders__export" variant="secondary" size="md" icon="download" :disabled="exporting" @click="exportList">Exporter</TvButton>
    </header>

    <AppMessage v-if="exportFailed" kind="error">L'export n'a pas pu être fait. Vérifie ta connexion et réessaie.</AppMessage>

    <AppMessage v-if="failed" kind="error">
      La liste n'a pas pu être chargée.
      <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
    </AppMessage>

    <div v-else-if="list && list.counts.all === 0 && !isFiltered" class="empty">
      <TvIcon name="orders" :size="36" />
      <b class="empty__title">Pas encore de commandes.</b>
      <p class="empty__text">Quand un client commande, sa commande apparaît ici et tu reçois un e-mail. Les commandes payées à la livraison attendent que tu les confirmes.</p>
      <TvButton class="orders__shop" :href="storeUrl()" target="_blank" rel="noopener" variant="secondary" size="md" icon="external">Voir la boutique</TvButton>
    </div>

    <template v-else-if="list">
      <div class="orders__tabs" role="group" aria-label="Statut">
        <button
          v-for="tab in tabs"
          :key="tab.status"
          class="orders__tab"
          type="button"
          :aria-pressed="tab.status === chosen.tab.status"
          @click="show({ status: tab.status })"
        >
          {{ tab.label }} <span class="orders__count">{{ list.counts[tab.status] }}</span>
        </button>
      </div>

      <div class="filters" role="search">
        <div class="filters__search">
          <TvIcon class="filters__icon" name="search" :size="20" />
          <input
            v-model="search"
            class="control filters__input"
            type="search"
            aria-label="Chercher une commande"
            placeholder="Numéro, téléphone ou nom"
            maxlength="100"
            @input="searchSoon"
          />
        </div>
        <select class="control" aria-label="Période" :value="chosen.period.word" @change="show({ period: periods.find((one) => one.word === ($event.target as HTMLSelectElement).value)!.period })">
          <option v-for="one in periods" :key="one.period" :value="one.word">{{ one.label }}</option>
        </select>
      </div>

      <AppMessage v-if="outcome" :kind="outcome.changed.length || outcome.failed.length ? 'warning' : 'success'">
        <span v-if="outcome.confirmed">{{ outcome.confirmed > 1 ? `${outcome.confirmed} commandes confirmées.` : '1 commande confirmée.' }}</span>
        <span v-if="outcome.changed.length">
          {{ outcome.changed.length > 1 ? `${numbers(outcome.changed)} n'ont pas pu être confirmées : elles ont changé.` : `${outcome.changed[0]} n'a pas pu être confirmée : elle a changé.` }}
        </span>
        <span v-if="outcome.failed.length">
          {{ outcome.failed.length > 1 ? `${numbers(outcome.failed)} n'ont pas pu être confirmées.` : `${outcome.failed[0]} n'a pas pu être confirmée.` }} Vérifie ta connexion et réessaie.
        </span>
      </AppMessage>

      <div v-if="selectedItems.length" class="orders__selection" role="region" aria-label="Commandes choisies">
        <b>{{ plural(selectedItems.length, 'commande sélectionnée', 'commandes sélectionnées') }}</b>
        <TvButton v-if="canConfirm" size="sm" icon="check" :disabled="confirming" @click="confirmSelected">
          {{ selectedItems.length > 1 ? `Confirmer les ${selectedItems.length}` : 'Confirmer la commande' }}
        </TvButton>
        <TvButton variant="secondary" size="sm" icon="print" @click="printSlips">Imprimer les bons de livraison</TvButton>
        <TvButton variant="secondary" size="sm" icon="close" @click="selected = []">Effacer la sélection</TvButton>
      </div>

      <div v-if="list.items.length === 0" class="empty">
        <b class="empty__title">Aucune commande ne correspond.</b>
        <TvButton v-if="isFiltered" variant="secondary" size="md" icon="close" @click="clearFilters">Effacer la recherche</TvButton>
      </div>

      <template v-else>
        <table class="table orders__table">
          <thead>
            <tr>
              <th scope="col" class="table__tick">
                <input type="checkbox" aria-label="Tout choisir" :checked="allTicked" @change="tickAll(($event.target as HTMLInputElement).checked)" />
              </th>
              <th scope="col">Commande</th>
              <th scope="col">Client</th>
              <th scope="col">Ville</th>
              <th scope="col">Articles</th>
              <th scope="col">Paiement</th>
              <th scope="col">Statut</th>
              <th scope="col" class="table__total">Total</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in list.items" :key="item.number">
              <td class="table__tick"><input v-model="selected" type="checkbox" :value="item.number" :aria-label="`Choisir la commande ${item.number}`" /></td>
              <td>
                <RouterLink class="orders__number" :to="`/commandes/${item.number}`">{{ item.number }}</RouterLink>
                <span class="second muted">{{ placed(item) }}</span>
              </td>
              <td>
                {{ item.customer }}
                <span class="second muted">{{ formatPhone(item.phone) }}</span>
                <span v-if="item.status === 'toConfirm' && item.noAnswers" class="second orders__alert">{{ plural(item.noAnswers, 'appel sans réponse', 'appels sans réponse') }}</span>
                <span v-if="item.refused" class="second orders__alert">{{ plural(item.refused, 'colis refusé', 'colis refusés') }}</span>
              </td>
              <td class="muted">{{ item.city }}</td>
              <td class="muted">{{ pieces(item.pieces) }}</td>
              <td class="muted">Paiement à la livraison</td>
              <td><OrderStatusMark :status="item.status" /></td>
              <td class="table__total">{{ formatPrice(item.totalMillimes) }}</td>
            </tr>
          </tbody>
        </table>

        <ul class="orders__cards">
          <li v-for="item in list.items" :key="item.number" class="orders__card">
            <RouterLink :to="`/commandes/${item.number}`" class="orders__card-link">
              <span class="orders__card-top"><b>{{ item.number }}</b> <OrderStatusMark :status="item.status" /></span>
              <span>{{ item.customer }}, {{ item.city }}</span>
              <span class="muted">Paiement à la livraison, {{ placed(item) }}</span>
              <span v-if="item.status === 'toConfirm' && item.noAnswers" class="orders__alert">{{ plural(item.noAnswers, 'appel sans réponse', 'appels sans réponse') }}</span>
              <b>{{ formatPrice(item.totalMillimes) }}</b>
            </RouterLink>
          </li>
        </ul>

        <nav v-if="shown" class="pages" aria-label="Pages">
          <span class="muted">Commandes {{ shown.from }} à {{ shown.to }} sur {{ shown.total }}</span>
          <span v-if="list.pages > 1" class="pages__buttons">
            <TvButton variant="secondary" size="sm" :disabled="list.page <= 1" @click="show({ page: list.page - 1 })">Précédente</TvButton>
            <TvButton variant="secondary" size="sm" :disabled="list.page >= list.pages" @click="show({ page: list.page + 1 })">Suivante</TvButton>
          </span>
        </nav>
      </template>
    </template>
  </div>
</template>

<style scoped src="@/components/list.css"></style>

<style scoped>
.orders__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin-bottom: 16px;
  border-bottom: 1px solid var(--tv-divider);
}

.orders__tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--tv-text-muted);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

.orders__tab[aria-pressed='true'] {
  border-bottom-color: var(--tv-text);
  color: var(--tv-text);
}

.orders__count {
  font-size: 13px;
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
}

.filters__icon {
  position: absolute;
  top: 50%;
  left: 12px;
  color: var(--tv-text-muted);
  transform: translateY(-50%);
}

/* As the hoodies list's controls */
.control {
  box-sizing: border-box;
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
  padding-left: 40px;
}

/* A second line under a cell's main word, as in the drops list */
.second {
  display: block;
  margin-top: 4px;
  font-size: 14px;
}

.orders__selection {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
}

.orders__number {
  color: inherit;
  font-weight: 600;
}

.orders__alert {
  color: var(--tv-error);
  font-weight: 600;
}

.table__tick {
  width: 32px;
}

.table__total {
  text-align: right;
  white-space: nowrap;
}

.orders__cards {
  display: none;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.orders__card-link {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
  color: inherit;
  text-decoration: none;
}

.orders__card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@media (max-width: 719px) {
  .orders__table,
  .orders__export,
  .orders__selection {
    display: none;
  }

  .orders__cards {
    display: flex;
  }
}
</style>
