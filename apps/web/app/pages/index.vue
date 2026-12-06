<script setup lang="ts">
// Placeholder home page: confirms the web store can reach the API.
// Replace it once we design the store.
const { public: { apiBase } } = useRuntimeConfig()

const { data: health, error } = await useFetch<{ status: string; database: string }>(
  `${apiBase}/health`,
  { server: true },
)
</script>

<template>
  <main>
    <h1>TUNIVIBE</h1>
    <p>Web store: environment ready.</p>
    <p v-if="health">API: {{ health.status }} · database: {{ health.database }}</p>
    <p v-else-if="error">API not reachable at {{ apiBase }}</p>
  </main>
</template>
