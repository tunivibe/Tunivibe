<script setup lang="ts">
import { TvButton } from '@tunivibe/ui'
import { RouterLink } from 'vue-router'
import type { CommonNotice, SavedForm } from '@/lib/useSavedForm'
import AppMessage from './AppMessage.vue'
import ConfirmDialog from './ConfirmDialog.vue'

/**
 * The frame of a page that edits one thing: its path and title, "Enregistrer" with its
 * message, the two columns, and the questions it asks. What it does is in useSavedForm.
 */
const props = defineProps<{
  saved: SavedForm
  /** The name of its styles, for example "hoodie" */
  name: string
  title: string
  list: { label: string; to: string }
  words: { gone: string; seeAll: string; failed: string }
  /** The page's own messages, and those that name what it edits */
  notices: Record<string, string> & Record<'changed' | 'notDeleted', string>
  /** Something is still on its way: wait before saving */
  busy?: boolean
}>()

// The same object for the whole life of the page
 
const { page, state, shownNotice, saving, save, load, reload, question, answer } = props.saved
const setPage = (element: unknown) => {
  page.value = element as HTMLElement | null
}

const common: Record<Exclude<CommonNotice, 'changed' | 'notDeleted'>, string> = {
  success: 'Modifications enregistrées.',
  incomplete: 'Il manque encore quelque chose : regarde les champs en rouge.',
  refused: "Certaines informations n'ont pas été acceptées. Vérifie les champs et réessaie.",
  failed: "L'enregistrement a échoué. Vérifie ta connexion et réessaie.",
}
const textOf = (notice: string) => ({ ...common, ...props.notices })[notice]
</script>

<template>
  <div v-if="state === 'gone'" class="gone" :class="`${name}__gone`">
    <h1 class="title">{{ words.gone }}</h1>
    <TvButton :as="RouterLink" :to="list.to" variant="secondary" size="md">{{ words.seeAll }}</TvButton>
  </div>

  <AppMessage v-else-if="state === 'failed'" kind="error">
    {{ words.failed }}
    <TvButton variant="secondary" size="sm" icon="refresh" @click="load">Réessayer</TvButton>
  </AppMessage>

  <div v-else-if="state === 'ready'" :ref="setPage" class="saved" :class="name">
    <div class="head">
      <div class="head__words">
        <nav class="crumbs" aria-label="Fil d'Ariane"><RouterLink :to="list.to">{{ list.label }}</RouterLink> / <span>{{ title }}</span></nav>
        <h1 class="title head__title"><span class="head__name">{{ title }}</span> <slot name="status" /></h1>
      </div>
      <div class="save">
        <AppMessage v-if="shownNotice" class="save__notice" :kind="shownNotice === 'success' ? 'success' : 'error'">
          {{ textOf(shownNotice) }}
          <TvButton v-if="shownNotice === 'changed'" variant="secondary" size="sm" icon="refresh" @click="reload">Recharger</TvButton>
        </AppMessage>
        <TvButton class="save__button" size="md" icon="check" :disabled="saving || busy" @click="save">Enregistrer</TvButton>
      </div>
    </div>

    <div class="columns">
      <div class="stack"><slot name="main" /></div>
      <div class="stack"><slot name="side" /></div>
    </div>

    <slot name="after" />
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

.gone {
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
.saved :deep([aria-invalid='true']),
.saved :deep([data-invalid]) {
  scroll-margin: 120px 0 180px;
}

/* On a phone: one column, and "Enregistrer" always at hand above the bottom bar */
@media (max-width: 900px) {
  .saved {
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
}
</style>
