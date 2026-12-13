<script setup lang="ts">
/** One field of the checkout, as the design's `.f`: its label, its hint, and what's wrong with it. */
const props = defineProps<{
  id: string
  label: string
  hint?: string
  error?: string
  type?: 'text' | 'email' | 'tel'
  autocomplete: string
  inputmode?: 'numeric' | 'text'
  maxlength?: number
}>()
const value = defineModel<string>({ required: true })
const describedBy = computed(() => [props.hint ? `${props.id}-hint` : '', props.error ? `${props.id}-error` : ''].filter(Boolean).join(' ') || undefined)
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <slot :described-by="describedBy">
      <input
        :id="id"
        v-model="value"
        :type="type ?? 'text'"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :maxlength="maxlength"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
      >
    </slot>
    <span v-if="hint" :id="`${id}-hint`" class="field__hint">{{ hint }}</span>
    <span v-if="error" :id="`${id}-error`" class="field__error">{{ error }}</span>
  </div>
</template>

<style scoped>
/* The design's .f */
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field label {
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.field :deep(input),
.field :deep(select) {
  box-sizing: border-box;
  width: 100%;
  min-height: 52px;
  padding: 0 14px;
  border: 1px solid var(--tv-text-muted);
  border-radius: var(--tv-radius);
  background-color: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  caret-color: var(--tv-accent);
}

/* Room for the shared arrow (tokens.css) */
.field :deep(select) {
  padding-right: 42px;
}

.field :deep([aria-invalid='true']) {
  border: 2px solid var(--tv-error);
}

.field__hint {
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

/* Bone-on-page text with a red dot, as the design's errors */
.field__error {
  display: flex;
  gap: 8px;
  align-items: baseline;
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.field__error::before {
  content: '';
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tv-error);
  transform: translateY(-1px);
}
</style>
