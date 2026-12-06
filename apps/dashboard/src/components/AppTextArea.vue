<script setup lang="ts">
import { computed, useId } from 'vue'
import './fields.css'

const model = defineModel<string>({ required: true })
const props = defineProps<{ label: string; hint?: string; error?: string; maxlength?: number; rows?: number }>()

const id = useId()
const describedBy = computed(
  () => [props.error && `${id}-error`, props.hint && `${id}-hint`].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <div class="field">
    <label class="field__label" :for="id">{{ label }}</label>
    <textarea
      :id="id"
      v-model="model"
      class="field__control"
      :rows="rows ?? 3"
      :maxlength="maxlength"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
    />
    <p v-if="error" :id="`${id}-error`" class="field__error">{{ error }}</p>
    <p v-if="hint" :id="`${id}-hint`" class="field__hint">{{ hint }}</p>
  </div>
</template>
