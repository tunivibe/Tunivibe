<script setup lang="ts">
defineProps<{ kind: 'success' | 'warning' | 'info' | 'error' }>()
</script>

<template>
  <div class="message" :class="`message--${kind}`" :role="kind === 'error' ? 'alert' : 'status'">
    <slot />
  </div>
</template>

<style scoped>
/* Dark text, with a dot and a border in the status colour (brand.md) */
.message {
  position: relative;
  padding: 10px 14px 10px 34px;
  border: 1px solid var(--message);
  border-radius: var(--tv-radius);
}

.message::before {
  content: '';
  position: absolute;
  top: 17px;
  left: 14px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--message);
}

.message--success {
  --message: var(--tv-success);
}

.message--warning {
  --message: var(--tv-warning);
}

.message--info {
  --message: var(--tv-info);
}

.message--error {
  --message: var(--tv-error);
}
</style>
