<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import '@/components/fields.css'

/** The day and hour of the release, with the browser's own fields, always in Tunisian time. */
const props = defineProps<{
  day: string
  hour: string
  /** The date in words */
  sentence: string
  error?: string
  /** The drop is out: the date can't change any more */
  fixed: boolean
}>()
const emit = defineEmits<{ day: [value: string]; hour: [value: string]; unreadable: [isUnreadable: boolean] }>()

const id = useId()
const dayInput = useTemplateRef<HTMLInputElement>('dayInput')
const hourInput = useTemplateRef<HTMLInputElement>('hourInput')
const describedBy = computed(() => (props.error ? `${id}-error ${id}-words` : `${id}-words`))

/**
 * The browser gives a half-typed date ("18/12/aaaa") as an empty one; only `badInput`
 * tells them apart. Its value may not have changed at all, so leaving the field counts too.
 */
function check() {
  emit('unreadable', [dayInput, hourInput].some((input) => input.value?.validity.badInput))
}
function typeDay(event: Event) {
  check()
  emit('day', (event.target as HTMLInputElement).value)
}
function typeHour(event: Event) {
  check()
  emit('hour', (event.target as HTMLInputElement).value.slice(0, 5))
}
</script>

<template>
  <div class="release">
    <div class="release__fields">
      <div class="field">
        <label class="field__label" :for="`${id}-day`">Jour</label>
        <input
          :id="`${id}-day`"
          ref="dayInput"
          class="field__control"
          type="date"
          max="9999-12-31"
          :value="day"
          :disabled="fixed"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="describedBy"
          @input="typeDay"
          @keyup="check"
          @blur="check"
        />
      </div>
      <div class="field">
        <label class="field__label" :for="`${id}-hour`">Heure, en Tunisie</label>
        <input
          :id="`${id}-hour`"
          ref="hourInput"
          class="field__control"
          type="time"
          :value="hour"
          :disabled="fixed"
          :aria-describedby="describedBy"
          @input="typeHour"
          @keyup="check"
          @blur="check"
        />
      </div>
    </div>
    <p v-if="error" :id="`${id}-error`" class="field__error">{{ error }}</p>
    <p :id="`${id}-words`" class="release__words">{{ sentence }}</p>
    <p v-if="fixed" class="release__words">Le drop est sorti : sa date ne change plus.</p>
  </div>
</template>

<style scoped>
.release {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.release__fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px;
}

/* The browsers' own date fields have their own height and alignment */
.field__control {
  height: 44px;
  text-align: left;
  -webkit-appearance: none;
  appearance: none;
}

.field__control:disabled {
  border-color: var(--tv-divider);
  background: none;
  color: var(--tv-text-muted);
  opacity: 1;
  -webkit-text-fill-color: currentColor;
}

.release__words {
  margin: 0;
  color: var(--tv-text-muted);
  font-size: 14px;
}

.release__words:empty {
  display: none;
}
</style>
