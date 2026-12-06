<script setup lang="ts">
import { computed, type Component } from 'vue'

const props = withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary'
    size?: 'lg' | 'md' | 'sm'
    href?: string
    as?: string | Component
    type?: 'button' | 'submit'
  }>(),
  { variant: 'primary', size: 'lg', href: undefined, as: undefined, type: 'button' },
)

const tag = computed(() => props.as ?? (props.href ? 'a' : 'button'))

/** Only the attributes that apply, so an empty href never overrides a link component's own. */
const ownAttrs = computed(() => ({
  ...(props.href ? { href: props.href } : {}),
  ...(tag.value === 'button' ? { type: props.type } : {}),
}))
</script>

<template>
  <component
    :is="tag"
    v-bind="ownAttrs"
    :class="['tv-button', `tv-button--${variant}`, `tv-button--${size}`]"
  >
    <slot />
  </component>
</template>

<style scoped>
.tv-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border: 2px solid transparent;
  border-radius: var(--tv-radius);
  font-family: var(--tv-font-body);
  font-weight: 600;
  letter-spacing: 0;
  line-height: 1;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--tv-dur-hover) var(--tv-ease),
    color var(--tv-dur-hover) var(--tv-ease),
    border-color var(--tv-dur-hover) var(--tv-ease),
    transform var(--tv-dur-press) var(--tv-ease);
}

.tv-button:active {
  transform: scale(0.98);
}

.tv-button--lg {
  min-height: 56px;
  padding: 0 32px;
  font-size: 16px;
}

.tv-button--md {
  min-height: 44px;
  padding: 0 18px;
  font-size: 15px;
}

.tv-button--sm {
  min-height: 36px;
  padding: 0 12px;
  font-size: 14px;
}

.tv-button--primary {
  background: var(--tv-action);
  color: var(--tv-on-action);
}

.tv-button--secondary {
  background: transparent;
  border-color: var(--tv-text);
  color: var(--tv-text);
}

.tv-button--primary:hover,
.tv-button--secondary:hover {
  background: var(--tv-text);
  border-color: var(--tv-text);
  color: var(--tv-page);
}
</style>
