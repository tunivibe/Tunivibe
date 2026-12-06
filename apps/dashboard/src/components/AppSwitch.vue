<script setup lang="ts">
const model = defineModel<boolean>({ required: true })
defineProps<{ label: string }>()
</script>

<template>
  <button class="switch" type="button" role="switch" :aria-checked="model ? 'true' : 'false'" @click="model = !model">
    <span class="switch__label">{{ label }}</span>
    <span class="switch__track" aria-hidden="true" />
  </button>
</template>

<style scoped>
.switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.switch__label {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.3;
}

.switch__track {
  position: relative;
  flex: none;
  width: 44px;
  height: 24px;
  border: 1px solid var(--tv-border);
  border-radius: 12px;
  transition: background-color var(--tv-dur-hover) var(--tv-ease);
}

.switch__track::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--tv-border);
  transition: transform var(--tv-dur-hover) var(--tv-ease);
}

.switch[aria-checked='true'] .switch__track {
  border-color: var(--tv-text);
  background: var(--tv-text);
}

.switch[aria-checked='true'] .switch__track::after {
  background: var(--tv-page);
  transform: translateX(20px);
}
</style>
