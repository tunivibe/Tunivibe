<script setup lang="ts">
import { parseStock, stockState, type Size } from '@tunivibe/schemas'
import { nextTick, useId, useTemplateRef } from 'vue'
import { photosKey, stockKey, type FormColour } from '@/lib/hoodieForm'
import { sizeLabel } from '@/lib/hoodies'
import type { PhotoUpload } from '@/lib/usePhotoUploads'
import PhotoStrip from './PhotoStrip.vue'

/** One colour of the hoodie: its photos, and how many pieces are left in each size. */
const props = defineProps<{
  /** Pieces ordered but not sent yet, per size (features/orders.md) */
  toSend?: Partial<Record<Size, number>>
  entry: FormColour
  sizes: Size[]
  position: number
  count: number
  uploads: PhotoUpload[]
  missingPhotos: string[]
  errors: Record<string, string>
}>()
const emit = defineEmits<{
  stock: [size: Size, typed: string]
  files: [files: File[], room: number]
  movePhoto: [from: number, to: number]
  removePhoto: [index: number]
  dismiss: [key: number]
  move: [to: number]
  remove: []
}>()

const id = useId()

/** Moving the block loses the focus: give it back to the same action, or to the other one at the end of the list. */
const block = useTemplateRef<HTMLElement>('block')
async function move(to: number) {
  const direction = to < props.position ? 'up' : 'down'
  emit('move', to)
  await nextTick()
  const buttons = [...(block.value?.querySelectorAll<HTMLButtonElement>('[data-move]') ?? [])]
  ;(buttons.find((button) => button.dataset.move === direction) ?? buttons[0])?.focus()
}

const stateOf = (size: Size) => {
  const pieces = parseStock(props.entry.stock[size])
  return pieces === null ? 'ok' : stockState(pieces)
}
const errorOf = (size: Size) => props.errors[stockKey(props.entry.colour.id, size)]
const colourError = () => props.errors[`colour.${props.entry.colour.id}`]
const photosError = () => props.errors[photosKey(props.entry.colour.id)]
</script>

<template>
  <section ref="block" class="colour" :aria-label="entry.colour.nameFr">
    <header class="colour__head">
      <span class="colour__swatch" :style="{ background: entry.colour.hex }" aria-hidden="true" />
      <h3 class="colour__name">{{ entry.colour.nameFr }}</h3>
      <span class="colour__actions">
        <button v-if="position > 0" class="colour__action" type="button" data-move="up" :aria-label="`Monter ${entry.colour.nameFr}`" @click="move(position - 1)">Monter</button>
        <button v-if="position < count - 1" class="colour__action" type="button" data-move="down" :aria-label="`Descendre ${entry.colour.nameFr}`" @click="move(position + 1)">Descendre</button>
        <button class="colour__action" type="button" :aria-label="`Retirer ${entry.colour.nameFr}`" @click="emit('remove')">Retirer</button>
      </span>
    </header>
    <p v-if="colourError()" class="field__error" tabindex="-1" data-invalid>{{ colourError() }}</p>

    <PhotoStrip
      :colour-name="entry.colour.nameFr"
      :photos="entry.photos"
      :uploads="uploads"
      :missing="missingPhotos"
      :main="position === 0"
      @files="(files, room) => emit('files', files, room)"
      @move="(from, to) => emit('movePhoto', from, to)"
      @remove="(index) => emit('removePhoto', index)"
      @dismiss="(key) => emit('dismiss', key)"
    />
    <p v-if="photosError()" class="field__error" tabindex="-1" data-invalid>{{ photosError() }}</p>

    <div v-if="sizes.length" class="colour__stock">
      <div v-for="size in sizes" :key="size" class="pieces" :class="[`pieces--${stateOf(size)}`, { 'pieces--error': errorOf(size) }]">
        <span class="pieces__size" aria-hidden="true">{{ sizeLabel(size) }}</span>
        <input
          class="pieces__input"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          maxlength="6"
          :aria-label="`${entry.colour.nameFr}, taille ${sizeLabel(size)}`"
          :aria-invalid="errorOf(size) ? 'true' : undefined"
          :aria-describedby="errorOf(size) ? `${id}-${size}` : undefined"
          :value="entry.stock[size]"
          @input="emit('stock', size, ($event.target as HTMLInputElement).value)"
        />
        <span class="pieces__state">{{ stateOf(size) === 'low' ? 'Stock faible' : stateOf(size) === 'out' ? 'Épuisé' : '' }}</span>
        <span v-if="toSend?.[size]" class="pieces__to-send">+ {{ toSend[size] }} à envoyer</span>
      </div>
    </div>
    <template v-for="size in sizes" :key="size">
      <p v-if="errorOf(size)" :id="`${id}-${size}`" class="field__error">{{ errorOf(size) }}</p>
    </template>
  </section>
</template>

<style scoped>
.colour {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 0;
  border-top: 1px solid var(--tv-divider);
}

.colour__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
}

.colour__swatch {
  flex: none;
  width: 18px;
  height: 18px;
  border: 1px solid var(--tv-border);
  border-radius: 50%;
}

.colour__name {
  min-width: 0;
  margin: 0;
  font-size: inherit;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.colour__actions {
  display: flex;
  gap: 16px;
  margin-left: auto;
}

.colour__action {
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

.colour__action:hover {
  text-decoration-color: var(--tv-accent);
}

.colour__stock {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.pieces {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 78px;
}

.pieces__size {
  font-size: 14px;
  font-weight: 600;
}

.pieces__input {
  width: 100%;
  min-height: 44px;
  padding: 0 6px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  text-align: center;
  caret-color: var(--tv-accent);
}

.pieces__state {
  min-height: 18px;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;
}

.pieces--low .pieces__input {
  border-color: var(--tv-warning);
}

.pieces--low .pieces__state {
  color: var(--tv-warning);
}

.pieces--out .pieces__input,
.pieces--error .pieces__input {
  border-color: var(--tv-error);
}

.pieces--out .pieces__state {
  color: var(--tv-error);
}

@media (max-width: 900px) {
  .pieces__input {
    font-size: 16px;
  }
}

/* Four sizes side by side on a phone */
@media (max-width: 560px) {
  .colour__stock {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  .pieces {
    width: auto;
  }

  .pieces__state {
    font-size: 12px;
    white-space: normal;
    text-align: center;
  }
}
.pieces__to-send {
  font-size: var(--tv-size-small);
  color: var(--tv-text-muted);
}
</style>
