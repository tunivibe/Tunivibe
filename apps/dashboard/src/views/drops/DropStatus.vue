<script setup lang="ts">
import type { DropStatus } from '@tunivibe/schemas'
import AppStatus from '@/components/AppStatus.vue'
import { dropStatusLabels } from '@/lib/drops'

defineProps<{ status: DropStatus }>()

const marks = { undated: 'ring-text', planned: 'ring-info', waiting: 'dot-warning', live: 'dot-success', ended: 'dot-line' } as const
</script>

<template>
  <AppStatus :mark="marks[status]">{{ dropStatusLabels[status] }}</AppStatus>
</template>
