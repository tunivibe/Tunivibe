<script setup lang="ts">
import type { ShownStatus } from '@tunivibe/schemas'
import AppStatus from '@/components/AppStatus.vue'
import { statusLabels } from '@/lib/hoodies'

/** "noStock" is for the page of a drop that isn't out: the hoodie would come out sold out. */
defineProps<{ status: ShownStatus | 'noStock' }>()

const marks = { live: 'dot-success', ready: 'dot-success', noStock: 'dot-warning', draft: 'ring-text', soldOut: 'cross' } as const
const labels = { ...statusLabels, noStock: 'Sans stock' }
</script>

<template>
  <AppStatus :mark="marks[status]">{{ labels[status] }}</AppStatus>
</template>
