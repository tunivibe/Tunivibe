<script setup lang="ts">
import { computed, useSlots, type Component } from 'vue'
import type { TvIconName } from './icons'
import TvIcon from './TvIcon.vue'

const props = withDefaults(
  defineProps<{
    /** primary: crimson; secondary: outlined; danger: outlined in the error colour, for deleting */
    variant?: 'primary' | 'secondary' | 'danger'
    size?: 'lg' | 'md' | 'sm'
    /** An icon before the words; alone, the button is a square icon button that needs an aria-label */
    icon?: TvIconName
    href?: string
    as?: string | Component
    type?: 'button' | 'submit'
  }>(),
  { variant: 'primary', size: 'lg', href: undefined, as: undefined, type: 'button', icon: undefined },
)
const slots = useSlots()
const iconOnly = computed(() => !!props.icon && !slots.default)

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
    :class="['tv-button', `tv-button--${variant}`, `tv-button--${size}`, { 'tv-button--icon': iconOnly }]"
  >
    <TvIcon v-if="icon" :name="icon" :size="size === 'lg' ? 20 : 18" />
    <slot />
  </component>
</template>

<style scoped>
.tv-button {
  box-sizing: border-box;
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

.tv-button--danger {
  background: transparent;
  border-color: var(--tv-error);
  color: var(--tv-error);
}

.tv-button--primary:hover,
.tv-button--secondary:hover {
  background: var(--tv-text);
  border-color: var(--tv-text);
  color: var(--tv-page);
}

.tv-button--danger:hover {
  background: var(--tv-error);
  color: var(--tv-page);
}

/* An icon alone: a square as tall as the size's button */
.tv-button--icon {
  padding: 0;
}

.tv-button--icon.tv-button--sm {
  width: 36px;
}

.tv-button--icon.tv-button--md {
  width: 44px;
}

.tv-button--icon.tv-button--lg {
  width: 56px;
}
</style>
