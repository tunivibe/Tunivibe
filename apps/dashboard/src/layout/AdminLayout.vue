<script setup lang="ts">
import { provide, ref } from 'vue'
import PhoneBars from './PhoneBars.vue'
import { PLUS_OPEN } from './plusPanel'
import SideMenu from './SideMenu.vue'

// While the "Plus" panel covers the page, the keyboard stays in the panel
const plusOpen = ref(false)
provide(PLUS_OPEN, plusOpen)
</script>

<template>
  <div class="tv-dashboard admin">
    <SideMenu class="admin__side" />
    <PhoneBars class="admin__phone" />
    <main class="admin__main" :inert="plusOpen || undefined">
      <div class="admin__in">
        <slot />
      </div>
    </main>
  </div>
</template>

<style scoped>
.admin {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  min-height: 100vh;
}

.admin__phone {
  display: none;
}

.admin__main {
  min-width: 0;
  padding: 28px 40px 72px;
}

.admin__in {
  max-width: 1112px;
}

/* Below 900px wide the dashboard switches to its phone layout. */
@media (max-width: 900px) {
  .admin {
    display: block;
  }

  .admin__side {
    display: none;
  }

  .admin__phone {
    display: block;
  }

  .admin__main {
    padding: 20px 16px 96px;
  }
}
</style>
