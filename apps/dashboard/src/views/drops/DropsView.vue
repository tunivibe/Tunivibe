<script setup lang="ts">
import type { DropListItem } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import AppMessage from '@/components/AppMessage.vue'
import { listDrops, releaseDay, releaseHour } from '@/lib/drops'
import DropStatus from './DropStatus.vue'

const drops = ref<DropListItem[] | null>(null)
const failed = ref(false)

// The pieces sold of a drop, out of all its pieces (features/orders.md, the design's "Sold")
const allPieces = (drop: DropListItem) => drop.piecesSold + drop.piecesLeft
const soldText = (drop: DropListItem) => `${drop.piecesSold} sur ${allPieces(drop)} ${allPieces(drop) > 1 ? 'pièces vendues' : 'pièce vendue'}`
const soldShare = (drop: DropListItem) => (allPieces(drop) ? Math.round((drop.piecesSold / allPieces(drop)) * 100) : 0)

async function load() {
  try {
    drops.value = await listDrops()
    failed.value = false
  } catch {
    failed.value = true
  }
}
void load()
</script>

<template>
  <div class="drops">
    <header class="list__top">
      <h1 class="list__title">Drops</h1>
      <TvButton :as="RouterLink" to="/drops/nouveau" size="md">
        <TvIcon name="plus" :size="20" />
        Prévoir un drop
      </TvButton>
    </header>

    <AppMessage v-if="failed" kind="error">
      La liste n'a pas pu être chargée.
      <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
    </AppMessage>

    <div v-else-if="drops?.length === 0" class="empty">
      <TvIcon name="drops" :size="36" />
      <b class="empty__title">Aucun drop pour l'instant.</b>
      <p class="empty__text">Prévois le premier : choisis ses hoodies, puis le jour et l'heure de sa sortie.</p>
    </div>

    <table v-else-if="drops" class="table">
      <thead>
        <tr>
          <th scope="col">Drop</th>
          <th scope="col">Sortie</th>
          <th scope="col">Hoodies</th>
          <th scope="col">Statut</th>
          <th scope="col">Vendues</th>
          <th scope="col"><span class="visually-hidden">Modifier</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="drop in drops" :key="drop.id">
          <td class="table__name">
            <RouterLink class="name" :to="`/drops/${drop.id}`">{{ drop.name }}</RouterLink>
            <p v-if="drop.introFr" class="intro muted">{{ drop.introFr }}</p>
          </td>
          <td class="table__date">
            <template v-if="drop.releaseAt">{{ releaseDay(drop.releaseAt) }} <span class="second muted">{{ releaseHour(drop.releaseAt) }}</span></template>
            <span v-else class="muted">Pas encore de date</span>
          </td>
          <td class="table__count">
            {{ drop.hoodies }}<span class="on-phone">{{ drop.hoodies > 1 ? ' hoodies' : ' hoodie' }}</span>
            <span v-if="drop.drafts > 0 && !drop.outAt" class="second drafts">{{ drop.drafts }} en brouillon</span>
          </td>
          <td class="table__status">
            <DropStatus :status="drop.status" />
            <span v-if="drop.announced && drop.status === 'planned'" class="second announced muted">Annoncé</span>
          </td>
          <td class="table__sold">
            <span class="sold muted">{{ soldText(drop) }}</span>
            <span class="sold__bar" aria-hidden="true"><i :style="{ width: `${soldShare(drop)}%` }" /></span>
          </td>
          <td class="table__edit"><TvButton :as="RouterLink" :to="`/drops/${drop.id}`" variant="secondary" size="sm" icon="edit" :aria-label="`Modifier ${drop.name}`" title="Modifier" /></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped src="@/components/list.css"></style>

<style scoped>
.table td {
  vertical-align: top;
}

.name {
  color: inherit;
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.name:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.intro {
  max-width: 52ch;
  margin: 4px 0 0;
  overflow-wrap: anywhere;
}

.table__date,
.table__count {
  white-space: nowrap;
}

.second {
  display: block;
  margin-top: 4px;
  font-size: 14px;
}

.drafts {
  color: var(--tv-warning);
  font-weight: 600;
}

.announced {
  /* Under the word, not under the mark */
  padding-left: 18px;
}

.on-phone {
  display: none;
}

/* On a phone: the date and the number of hoodies under the name, on one line each */
@media (max-width: 900px) {
  .table__date,
  .table__count {
    grid-column: 1 / -1;
  }

  .table tr {
    gap: 6px 12px;
  }

  .table__date .second,
  .table__count .second {
    display: inline;
    margin: 0;
  }

  .table__count .second::before {
    content: ' · ';
  }

  .on-phone {
    display: inline;
  }
}
.sold {
  display: block;
  font-size: var(--tv-size-small);
}

.sold__bar {
  display: block;
  width: 100%;
  max-width: 160px;
  height: 4px;
  margin-top: 6px;
  background: var(--tv-divider);
  border-radius: 2px;
  overflow: hidden;
}

.sold__bar i {
  display: block;
  height: 100%;
  background: var(--tv-accent);
}
</style>
