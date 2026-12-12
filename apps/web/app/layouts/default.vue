<script setup lang="ts">
// While the phone menu covers the page, the keyboard stays in the menu
const menuOpen = usePhoneMenuOpen()
</script>

<template>
  <div class="site">
    <DropBand :inert="menuOpen || undefined" />
    <SiteHeader />
    <main class="site__main" :inert="menuOpen || undefined">
      <slot />
    </main>
    <SiteFooter :inert="menuOpen || undefined" />
    <ClientOnly>
      <BagPanel />
    </ClientOnly>
  </div>
</template>

<style scoped>
.site {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.site__main {
  flex: 1;
}
</style>
