<script setup lang="ts">
import { TvLogo } from '@tunivibe/ui'
import './auth-forms.css'
</script>

<template>
  <div class="tv-dashboard auth">
    <div class="auth__brand">
      <TvLogo class="auth__logo auth__logo--large" :size="160" />
      <TvLogo class="auth__logo auth__logo--small" :size="64" />
      <span class="auth__admin">Admin</span>
    </div>
    <main class="auth__main">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.auth {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100vh;
  font-size: 16px;
}

.auth__brand {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  padding: 56px;
  background: var(--tv-accent);
  color: var(--tv-on-action);
  overflow: hidden;
}

.auth__logo--small {
  display: none;
}

.auth__admin {
  margin-top: 8px;
  font-family: var(--tv-font-hand);
  font-size: 40px;
  line-height: 1.2;
}

.auth__main {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 56px;
}

/* On a phone the burgundy panel becomes a band above the form */
@media (max-width: 900px) {
  .auth {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  .auth__brand {
    flex-direction: row;
    justify-content: flex-start;
    align-items: baseline;
    gap: 12px;
    padding: 24px 16px;
  }

  .auth__logo--large {
    display: none;
  }

  .auth__logo--small {
    display: inline-block;
  }

  .auth__admin {
    margin-top: 0;
    font-size: 28px;
  }

  .auth__main {
    align-items: flex-start;
    padding: 32px 16px;
  }
}
</style>
