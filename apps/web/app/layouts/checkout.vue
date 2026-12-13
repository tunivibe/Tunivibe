<script setup lang="ts">
import { TvLogo } from '@tunivibe/ui'

/**
 * The checkout's frame (features/orders.md, the design's Checkout): back to the bag, the logo and a
 * slim footer. No band, menu or bag panel: nothing should pull someone out of an order.
 */
const { t } = useI18n()
const localePath = useLocalePath()
</script>

<template>
  <div class="checkout-frame">
    <header class="checkout-frame__head">
      <NuxtLink class="checkout-frame__back" :to="localePath('sac')">{{ t('checkout.back') }}</NuxtLink>
      <NuxtLink class="checkout-frame__logo" :to="localePath('index')" :aria-label="t('header.home')">
        <TvLogo :size="32" class="checkout-frame__logo-text" />
      </NuxtLink>
      <span />
    </header>
    <main class="checkout-frame__main">
      <slot />
    </main>
    <footer class="checkout-frame__foot">
      <span>{{ t('footer.copyright') }}</span>
      <p class="checkout-frame__legal">
        <NuxtLink :to="localePath('conditions-de-vente')">{{ t('checkout.terms') }}</NuxtLink>
        <NuxtLink :to="localePath('confidentialite')">{{ t('checkout.privacy') }}</NuxtLink>
      </p>
    </footer>
  </div>
</template>

<style scoped>
/* From the design's Checkout: a header of 72px, the page up to 1280px, a footer of one line */
.checkout-frame {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.checkout-frame__head {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 16px;
  align-items: center;
  min-height: 72px;
  padding: 0 var(--tv-gutter);
  border-bottom: 1px solid var(--tv-divider);
}

.checkout-frame__back,
.checkout-frame__legal a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

.checkout-frame__back {
  justify-self: start;
}

.checkout-frame__logo {
  display: flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
}

.checkout-frame__main {
  flex: 1;
}

.checkout-frame__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 32px;
  align-items: center;
  justify-content: space-between;
  padding: 12px var(--tv-gutter);
  border-top: 1px solid var(--tv-divider);
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.checkout-frame__legal {
  display: flex;
  gap: 24px;
  margin: 0;
}

@media (hover: hover) {
  .checkout-frame__back:hover,
  .checkout-frame__legal a:hover {
    text-decoration-color: var(--tv-accent);
  }
}

@media (max-width: 879px) {
  .checkout-frame__head {
    min-height: 60px;
  }

  .checkout-frame__back {
    font-size: var(--tv-size-small);
  }
}
</style>
