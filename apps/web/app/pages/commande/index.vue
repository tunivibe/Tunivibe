<script setup lang="ts">
/** The checkout (features/orders.md): drawn in the browser, as the bag; the server never knows it. */
definePageMeta({ layout: 'checkout' })
const { t } = useI18n()
useHead({ title: () => `${t('checkout.title')} · TUNIVIBE` })
</script>

<template>
  <ClientOnly>
    <CheckoutView />
  </ClientOnly>
</template>
