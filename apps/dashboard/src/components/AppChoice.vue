<script setup lang="ts" generic="T extends string">
import { useId } from 'vue'
import './fields.css'

/** One choice among a few (radio buttons), or several when `multiple` (checkboxes). */
const props = defineProps<{
  modelValue: T | T[]
  legend: string
  options: readonly { value: T; label: string }[]
  multiple?: boolean
  stacked?: boolean
  error?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: never] }>()

const id = useId()
const isChosen = (value: T) => (Array.isArray(props.modelValue) ? props.modelValue.includes(value) : props.modelValue === value)

function choose(event: Event, value: T) {
  if (!props.multiple) {
    emit('update:modelValue', value as never)
    return
  }
  // The box follows its parent, which may ask a question before accepting the change
  const box = event.target as HTMLInputElement
  box.checked = isChosen(value)
  const chosen = props.options.map((option) => option.value).filter((one) => (one === value ? !isChosen(one) : isChosen(one)))
  emit('update:modelValue', chosen as never)
}
</script>

<template>
  <fieldset class="field" :aria-describedby="error ? `${id}-error` : undefined">
    <legend class="field__label choice__legend">{{ legend }}</legend>
    <div class="choice" :class="{ 'choice--stacked': stacked }">
      <label v-for="option in options" :key="option.value" class="choice__option" :class="{ 'choice__option--on': isChosen(option.value) }">
        <input
          class="choice__input"
          :type="multiple ? 'checkbox' : 'radio'"
          :name="id"
          :value="option.value"
          :checked="isChosen(option.value)"
          :aria-invalid="error ? 'true' : undefined"
          @change="choose($event, option.value)"
        />
        {{ option.label }}
      </label>
    </div>
    <p v-if="error" :id="`${id}-error`" class="field__error">{{ error }}</p>
  </fieldset>
</template>

<style scoped>
.choice__legend {
  margin-bottom: 6px;
}

.choice {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.choice--stacked {
  flex-direction: column;
}

.choice__option {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--tv-border);
  border-radius: var(--tv-radius);
  font-weight: 600;
  cursor: pointer;
}

.choice__option--on {
  border-color: var(--tv-text);
  box-shadow: inset 0 0 0 1px var(--tv-text);
}

.choice__input {
  flex: none;
  width: 18px;
  height: 18px;
  margin: 0;
  accent-color: var(--tv-text);
}
</style>
