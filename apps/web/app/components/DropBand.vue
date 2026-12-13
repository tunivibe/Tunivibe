<script setup lang="ts">
import { formatDropMoment, timeLeftParts, type StoreLanguage } from '~/utils/store-time'

// The next drop, above the header on every page (features/home.md, "The band")
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { next, zero } = useNextDrop()
const { left } = useCountdown(next)
const language = computed(() => locale.value as StoreLanguage)
// The first screen of the home page fills the screen below the band
useHead({ bodyAttrs: { class: computed(() => (next.value ? 'has-band' : '')) } })
</script>

<template>
  <aside v-if="next" class="drop-band" role="region" :aria-label="t('band.label')">
    <div class="drop-band__in">
      <template v-if="!zero">
        <span class="drop-band__what">
          <b>{{ next.name }}</b>
          <span class="drop-band__long">{{ formatDropMoment(next.releaseAt, language, 'long') }}</span>
          <span class="drop-band__short">{{ formatDropMoment(next.releaseAt, language, 'short') }}</span>
        </span>
        <!-- "9 j 04 h 11 min 56 s", its numbers apart from their units -->
        <time class="drop-band__left" :datetime="next.releaseAt"
          ><span v-for="(part, index) in timeLeftParts(left, language)" :key="part.unit" class="drop-band__part"
            >{{ index ? ' ' : '' }}<span class="drop-band__value">{{ part.value }}</span
            ><span class="drop-band__unit">{{ ' ' + part.unit }}</span></span
          ></time
        >
      </template>
      <template v-else>
        <span class="drop-band__what">{{ t('band.out', { name: next.name }) }}</span>
        <NuxtLink class="drop-band__link" :to="localePath({ name: 'index', hash: '#drop' })">{{ t('band.see') }}</NuxtLink>
      </template>
    </div>
  </aside>
</template>

<style scoped>
/* From the preview's .band (docs/plans/2026-12-11-home-preview.html) */
:global(body.has-band) {
  --tv-band: 44px;
}

.drop-band {
  position: relative;
  z-index: 60;
  background: var(--tv-action);
  color: var(--tv-on-action);
  /* The keyboard's focus outline in bone on this dark ground */
  --tv-focus: var(--tv-page);
  font-size: 15px;
}

.drop-band__in {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px 24px;
  max-width: var(--tv-content-width);
  min-height: 44px;
  margin: 0 auto;
  padding: 0 var(--tv-gutter);
}

.drop-band b {
  margin-right: 14px;
  font-weight: 600;
}

.drop-band__left {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  word-spacing: 0.1em;
  white-space: nowrap;
}

.drop-band__short {
  display: none;
}

.drop-band__link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 6px;
}

/*
 * On a phone, one row: the drop and its day on the left, one above the other; the countdown on
 * the right, its numbers large and its units small, so it reads at a glance.
 */
@media (max-width: 720px) {
  :global(body.has-band) {
    --tv-band: 56px;
  }

  .drop-band {
    font-size: 14px;
  }

  .drop-band__in {
    gap: 12px;
    min-height: 56px;
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .drop-band__what {
    display: flex;
    flex-direction: column;
    min-width: 0;
    line-height: 1.3;
  }

  .drop-band b {
    margin-right: 0;
  }

  .drop-band__long {
    display: none;
  }

  .drop-band__short {
    display: block;
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .drop-band__left {
    flex: none;
    font-weight: 500;
    line-height: 1;
  }

  .drop-band__value {
    font-size: 18px;
    font-weight: 600;
  }

  .drop-band__unit {
    font-size: 12px;
  }
}
</style>
