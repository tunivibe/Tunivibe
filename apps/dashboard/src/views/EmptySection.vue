<script setup lang="ts">
import { useRoute } from 'vue-router'

const route = useRoute()
</script>

<template>
  <h1 class="title">{{ route.meta.title }}</h1>
</template>

<style scoped>
.title {
  margin: 0;
  font-size: var(--tv-size-page-title);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.01em;
}
</style>
