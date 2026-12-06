<script setup lang="ts">
import { MAX_PHOTOS_PER_COLOUR, type PhotoDto } from '@tunivibe/schemas'
import { TvIcon } from '@tunivibe/ui'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import type { PhotoUpload } from '@/lib/usePhotoUploads'
import { useSortable } from '@/lib/useSortable'

/** The photos of one colour: sending, ordering and removing them. */
const props = defineProps<{
  colourName: string
  photos: PhotoDto[]
  uploads: PhotoUpload[]
  /** Photos the API no longer has */
  missing: string[]
  /** Whether the first photo is the one on the shop's card */
  main: boolean
}>()
const emit = defineEmits<{ files: [files: File[], room: number]; move: [from: number, to: number]; remove: [index: number]; dismiss: [key: number] }>()

const strip = useTemplateRef<HTMLElement>('strip')
useSortable(strip, '.photo--ready', (from, to) => emit('move', from, to))

const waiting = computed(() => props.uploads.filter((upload) => !upload.error))
const refused = computed(() => props.uploads.filter((upload) => upload.error))
const room = computed(() => MAX_PHOTOS_PER_COLOUR - props.photos.length - waiting.value.length)

const isDropTarget = ref(false)
function take(files: FileList | File[] | null | undefined) {
  isDropTarget.value = false
  if (files?.length) emit('files', Array.from(files), room.value)
}
function choose(event: Event) {
  const input = event.target as HTMLInputElement
  take(input.files ? Array.from(input.files) : null)
  // So that choosing the same file again is noticed
  input.value = ''
}

const openMenu = ref<string | null>(null)
/** Near the left edge, the menu opens to the right */
const isTurned = ref(false)
const buttonOf = (index: number) => strip.value?.querySelectorAll<HTMLButtonElement>('.photo__button')[index]

/** The menu takes the focus itself: Safari doesn't give it to a clicked button, and Escape needs it. */
async function toggleMenu(id: string) {
  openMenu.value = openMenu.value === id ? null : id
  isTurned.value = false
  await nextTick()
  const menu = strip.value?.querySelector<HTMLElement>('.photo__menu')
  if (!menu) return
  isTurned.value = menu.getBoundingClientRect().left < 8
  menu.querySelector<HTMLButtonElement>('button')?.focus()
}
const onPointerDown = (event: Event) => {
  if (!(event.target as Element).closest?.('.photo__menu, .photo__button')) openMenu.value = null
}
onMounted(() => document.addEventListener('pointerdown', onPointerDown))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown))

async function act(action: () => void, focusOn: number) {
  openMenu.value = null
  action()
  await nextTick()
  const last = Math.max(0, props.photos.length - 1)
  buttonOf(Math.min(focusOn, last))?.focus()
}
function closeMenu(index: number) {
  if (openMenu.value === null) return
  openMenu.value = null
  buttonOf(index)?.focus()
}
function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !(event.currentTarget as HTMLElement).contains(next)) openMenu.value = null
}
</script>

<template>
  <div
    class="photos"
    :class="{ 'photos--drop': isDropTarget }"
    @dragover.prevent="isDropTarget = true"
    @dragleave="isDropTarget = false"
    @drop.prevent="take(($event as DragEvent).dataTransfer?.files)"
  >
    <ul ref="strip" class="photos__strip" :aria-label="`Photos en ${colourName}`">
      <li
        v-for="(photo, index) in photos"
        :key="photo.id"
        class="photo photo--ready"
        :class="{ 'photo--missing': missing.includes(photo.id) }"
        @keydown.esc.stop="closeMenu(index)"
        @focusout="onFocusOut"
      >
        <img class="photo__image" :src="photo.urls.small" :alt="`${colourName}, photo ${index + 1}`" draggable="false" />
        <span v-if="main && index === 0" class="photo__main">Principale</span>
        <button
          class="photo__button"
          type="button"
          :aria-label="`Photo ${index + 1} en ${colourName}`"
          :aria-expanded="openMenu === photo.id ? 'true' : 'false'"
          @click="toggleMenu(photo.id)"
        >
          <TvIcon name="more" :size="20" />
        </button>
        <div v-if="openMenu === photo.id" class="photo__menu" :class="{ 'photo__menu--turned': isTurned }">
          <button v-if="index > 0" type="button" @click="act(() => emit('move', index, index - 1), index - 1)">Avancer</button>
          <button v-if="index < photos.length - 1" type="button" @click="act(() => emit('move', index, index + 1), index + 1)">Reculer</button>
          <button v-if="index > 0" type="button" @click="act(() => emit('move', index, 0), 0)">Mettre en premier</button>
          <button type="button" @click="act(() => emit('remove', index), index)">Supprimer</button>
        </div>
      </li>
      <li v-for="upload in waiting" :key="`envoi-${upload.key}`" class="photo photo--sending">
        <span role="status">Envoi…</span>
        <button class="photos__dismiss" type="button" aria-label="Annuler l'envoi" @click="emit('dismiss', upload.key)">Annuler</button>
      </li>
      <li v-if="room > 0" class="photo photo--add">
        <label class="photo__add">
          <TvIcon name="plus" :size="20" />
          Photos
          <input class="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple :aria-label="`Ajouter des photos en ${colourName}`" @change="choose" />
        </label>
      </li>
    </ul>
    <p v-for="upload in refused" :key="upload.key" class="photos__error" role="alert">
      {{ upload.error }}
      <button class="photos__dismiss" type="button" @click="emit('dismiss', upload.key)">OK</button>
    </p>
    <p v-if="photos.some((photo) => missing.includes(photo.id))" class="photos__error" tabindex="-1" data-invalid>Cette photo n'est plus disponible. Retire-la et ajoute-la à nouveau.</p>
  </div>
</template>

<style scoped>
.photos {
  border-radius: var(--tv-radius);
}

.photos--drop {
  outline: 2px dashed var(--tv-accent);
  outline-offset: 6px;
}

.photos__strip {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.photo {
  position: relative;
  aspect-ratio: 3 / 4;
  background: var(--tv-photo);
}

.photo--ready {
  cursor: grab;
  /* A long press starts dragging instead of opening the phone's own menu */
  -webkit-touch-callout: none;
  user-select: none;
}

.photo--missing {
  outline: 2px solid var(--tv-error);
}

.photo__image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
}

.photo__main {
  position: absolute;
  bottom: 6px;
  left: 6px;
  padding: 4px 7px;
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}

.photo__button {
  position: absolute;
  top: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--tv-text);
  cursor: pointer;
}

.photo__button :deep(svg) {
  padding: 4px;
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  box-sizing: content-box;
}

.photo__menu {
  position: absolute;
  top: 42px;
  right: 4px;
  z-index: 2;
  display: flex;
  flex-direction: column;
  min-width: 164px;
  padding: 4px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
}

.photo__menu--turned {
  right: auto;
  left: 4px;
}

.photo__menu button {
  min-height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--tv-radius);
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.photo__menu button:hover {
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

.photo--sending {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-items: center;
  justify-content: center;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.photo--add {
  background: none;
}

.photo__add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  height: 100%;
  border: 1px dashed var(--tv-border);
  border-radius: var(--tv-radius);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.photo__add:focus-within {
  outline: 2px solid var(--tv-focus);
  outline-offset: 2px;
}

@media (max-width: 560px) {
  .photos__strip {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .photo__main {
    font-size: 12px;
  }
}

.photos__error {
  margin: 10px 0 0;
  color: var(--tv-error);
  font-size: 13px;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.photos__dismiss {
  min-height: 44px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--tv-text);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}
</style>
