<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'
import AdminLayout from '@/layout/AdminLayout.vue'
import AuthLayout from '@/layout/AuthLayout.vue'

const route = useRoute()
</script>

<template>
  <!-- The sign-in pages have their own layout; nothing shows until the first page is known -->
  <AuthLayout v-if="route.meta.public">
    <RouterView />
  </AuthLayout>
  <AdminLayout v-else-if="route.matched.length">
    <RouterView />
  </AdminLayout>
</template>
