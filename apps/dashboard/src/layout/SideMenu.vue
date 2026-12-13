<script setup lang="ts">
import { TvIcon, TvLogo } from '@tunivibe/ui'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { beforeLosingWork } from '@/lib/unsavedWork'
import { useSessionStore } from '@/stores/session'
import { initials } from './initials'
import { sections, storeUrl } from './sections'

const session = useSessionStore()
const route = useRoute()
const router = useRouter()

function signOut() {
  return beforeLosingWork(async () => {
    await session.signOut()
    await router.push({ name: 'connexion' })
  })
}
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
          :aria-current="route.meta.section === section.name ? 'page' : undefined"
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
        <template v-if="session.member">
          <div class="side__me">
            <span class="side__initials" aria-hidden="true">{{ initials(session.member.name) }}</span>
            <span class="side__name">{{ session.member.name }}</span>
          </div>
          <button class="side__link side__sign-out" type="button" @click="signOut">
            <TvIcon name="sign-out" :size="20" />
            Se déconnecter
          </button>
        </template>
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
  background: color-mix(in srgb, var(--tv-text) 6%, transparent);
}

/* Who is signed in: their initials and name, then "Se déconnecter" as a row of the menu */
.side__me {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 12px 6px;
}

.side__initials {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: var(--tv-radius);
  background: var(--tv-text);
  color: var(--tv-page);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.side__name {
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.side__sign-out {
  width: 100%;
  border: 0;
  background: none;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.side__link[aria-current='page'] {
  background: var(--tv-text);
  color: var(--tv-page);
}
</style>
