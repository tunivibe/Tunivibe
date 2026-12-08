<script setup lang="ts">
import type { ProductListItem } from '@tunivibe/schemas'
import { TvTape } from '@tunivibe/ui'
import { nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { rowStatus } from '@/lib/dropForm'
import { useSortable } from '@/lib/useSortable'
import HoodieStatus from '@/views/hoodies/HoodieStatus.vue'

/** The hoodies of a drop in the order of the store, moved by dragging or with their buttons. */
const props = defineProps<{
  hoodies: ProductListItem[]
  /** The ones the home page shows */
  home: string[]
  isOut: boolean
  /** Why a hoodie can't stay, by its id */
  errors: Record<string, string | undefined>
  /** The ones that were removed, then put back because the drop came out meanwhile */
  putBack: string[]
}>()
const emit = defineEmits<{ move: [from: number, to: number]; remove: [hoodie: ProductListItem] }>()

const list = useTemplateRef<HTMLElement>('list')
useSortable(list, '.row', (from, to) => emit('move', from, to))

/** Said to people who don't see the list move */
const said = ref('')

/** Moving a row loses the focus: give it back to the same action, or to the other one at the end of the list. */
async function move(from: number, to: number) {
  const { id, name } = props.hoodies[from]!
  emit('move', from, to)
  said.value = `${name} : place ${to + 1} sur ${props.hoodies.length}.`
  await nextTick()
  const buttons = [...(list.value?.querySelectorAll<HTMLButtonElement>(`[data-hoodie="${id}"] [data-move]`) ?? [])]
  ;(buttons.find((button) => button.dataset.move === (to < from ? 'up' : 'down')) ?? buttons[0])?.focus()
}
</script>

<template>
  <div>
    <ul ref="list" class="rows">
      <li v-for="(hoodie, index) in hoodies" :key="hoodie.id" class="row" :class="{ 'row--error': errors[hoodie.id] }" :data-hoodie="hoodie.id">
        <span class="row__photo"><img v-if="hoodie.photo" :src="hoodie.photo.urls.small" alt="" loading="lazy" draggable="false" /></span>
        <div class="row__words">
          <p class="row__title">
            <RouterLink class="row__name" :to="`/hoodies/${hoodie.id}`" draggable="false">{{ hoodie.name }}</RouterLink>
            <span v-if="home.includes(hoodie.id)" class="row__home">Accueil</span>
          </p>
          <TvTape v-if="hoodie.line" :text="hoodie.line" />
          <span v-else class="row__none">Sans phrase</span>
        </div>
        <HoodieStatus class="row__status" :status="rowStatus(hoodie, isOut)" />
        <span class="row__actions">
          <button v-if="index > 0" class="row__action" type="button" data-move="up" :aria-label="`Monter ${hoodie.name}`" @click="move(index, index - 1)">Monter</button>
          <button v-if="index < hoodies.length - 1" class="row__action" type="button" data-move="down" :aria-label="`Descendre ${hoodie.name}`" @click="move(index, index + 1)">Descendre</button>
          <button class="row__action" type="button" :aria-label="`Retirer ${hoodie.name}`" @click="emit('remove', hoodie)">Retirer</button>
        </span>
        <p v-if="errors[hoodie.id]" class="field__error row__error" tabindex="-1" data-invalid>{{ errors[hoodie.id] }}</p>
        <p v-else-if="putBack.includes(hoodie.id)" class="row__note">Remis dans la liste : sans drop, il resterait en vente. Pour le cacher, mets-le en brouillon sur sa page.</p>
      </li>
    </ul>
    <p class="rows__said visually-hidden" role="status">{{ said }}</p>
  </div>
</template>

<style scoped>
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  gap: 2px 14px;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid var(--tv-divider);
  background: var(--tv-page);
  cursor: grab;
  /* A long press starts dragging instead of opening the phone's own menu */
  -webkit-touch-callout: none;
  user-select: none;
}

.row__photo {
  grid-row: span 2;
  align-self: start;
  width: 48px;
  height: 64px;
  overflow: hidden;
  background: var(--tv-photo);
}

.row__photo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.row__words {
  grid-row: span 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.row__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  margin: 0;
}

.row__name {
  color: inherit;
  font-weight: 600;
  line-height: 1.3;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.row__name:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}

.row__home {
  padding: 1px 6px;
  border: 1px solid var(--tv-divider);
  border-radius: var(--tv-radius);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
}

.row__none {
  color: var(--tv-text-muted);
  font-size: 14px;
}

.row__status {
  justify-self: end;
}

.row__actions {
  display: flex;
  gap: 16px;
  justify-self: end;
}

.row__action {
  min-height: 44px;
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

.row__action:hover {
  text-decoration-color: var(--tv-accent);
}

.row__error,
.row__note {
  grid-column: 2 / -1;
}

.row__note {
  margin: 0;
  color: var(--tv-warning);
  font-size: 14px;
  font-weight: 600;
}

/* On a phone: the state under the name, and the buttons on their own line */
@media (max-width: 560px) {
  .row {
    grid-template-columns: 48px minmax(0, 1fr);
  }

  .row__photo {
    grid-row: span 3;
  }

  .row__words {
    grid-row: auto;
  }

  .row__status {
    justify-self: start;
    margin-top: 8px;
  }

  .row__actions {
    justify-self: start;
  }
}
</style>
