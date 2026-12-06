<script setup lang="ts">
import { TvIcon, TvLogo } from '@tunivibe/ui'
import { RouterLink } from 'vue-router'
import { sections, storeUrl } from './sections'
</script>

<template>
  <aside class="side">
    <div class="side__in">
      <RouterLink class="side__logo" to="/commandes" aria-label="TUNIVIBE Admin, commandes">
        <TvLogo :size="28" />
        <span class="side__admin">Admin</span>
      </RouterLink>

      <nav class="side__nav" aria-label="Sections">
        <RouterLink
          v-for="section in sections"
          :key="section.name"
          class="side__link"
          :to="section.path"
        >
          <TvIcon :name="section.icon" :size="20" />
          {{ section.label }}
        </RouterLink>
      </nav>

      <div class="side__foot">
        <a class="side__link" :href="storeUrl()" target="_blank" rel="noopener noreferrer">
          <TvIcon name="external" :size="20" />
          Voir la boutique
        </a>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.side {
  border-right: 1px solid var(--tv-divider);
}

.side__in {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  height: 100dvh;
  padding: 20px 16px 16px;
}

.side__logo {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 0 12px 20px;
  color: inherit;
  text-decoration: none;
}

.side__admin {
  font-size: 13px;
  font-weight: 600;
  color: var(--tv-text-muted);
}

.side__nav,
.side__foot {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.side__foot {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--tv-divider);
}

.side__link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  padding: 0 12px;
  border-radius: var(--tv-radius);
  color: inherit;
  font-weight: 600;
  text-decoration: none;
  transition: background-color var(--tv-dur-hover) var(--tv-ease);
}

.side__link:hover {
  background: rgba(11, 11, 11, 0.06);
}

.side__link[aria-current='page'] {
  background: var(--tv-text);
  color: var(--tv-page);
}
</style>
