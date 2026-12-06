<script setup lang="ts">
// Placeholder home page: confirms the dashboard can reach the API.
// Replace it once we design the dashboard.
import { onMounted, ref } from 'vue'
import { apiBase, getHealth, type HealthStatus } from '@/lib/api'

const health = ref<HealthStatus | null>(null)
const failed = ref(false)

onMounted(async () => {
  try {
    health.value = await getHealth()
  } catch {
    failed.value = true
  }
})
</script>

<template>
  <main>
    <h1>TUNIVIBE Dashboard</h1>
    <p>Admin dashboard: environment ready.</p>
    <p v-if="health">API: {{ health.status }} · database: {{ health.database }}</p>
    <p v-else-if="failed">API not reachable at {{ apiBase }}</p>
  </main>
</template>
