<script setup lang="ts">
import { SHOP_LIMITS, type ShopDoor } from '@tunivibe/schemas'
import { TvButton, TvIcon } from '@tunivibe/ui'
import { formatDropMoment, formatTimeLeft, type StoreLanguage } from '~/utils/store-time'
import type { ShopFilters } from '~/utils/shop'

/**
 * The shop (features/shop.md): one page behind three doors, Homme, Femme and Nouveau drop.
 * The API gives every hoodie on sale behind the door; the address holds the filters, so a
 * shared link or the Back button shows the same hoodies.
 */
const props = defineProps<{ door: ShopDoor }>()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const hoodiePath = useHoodiePath()
const language = computed(() => locale.value as StoreLanguage)
const NuxtLink = resolveComponent('NuxtLink')

// Awaited: the page is drawn once its answer is there (2.5 seconds at most), so it never says "nothing here" while
// the answer is on its way, and Back finds the page as long as it was
const { shop, pending, refresh } = await useShop(props.door)
// The page's own filters: each change builds on the last one at once, even before the address has caught up
const filters = ref<ShopFilters>(readShopQuery(route.query, props.door))
const view = computed(() => viewShop(shop.value?.hoodies ?? [], filters.value, props.door))
const applied = computed(() => view.value.applied)

let writing = 0
/** A change of filter shows the first page again; the sort and "Afficher plus" keep what is shown. */
async function apply(change: Partial<ShopFilters>, keepShown = false) {
  filters.value = withPriceInOrder({ ...applied.value, ...(keepShown ? {} : { shown: SHOP_LIMITS.page }), ...change })
  writing += 1
  try {
    await router.replace({ query: writeShopQuery(filters.value, props.door) })
  } finally {
    writing -= 1
  }
}
// The address changed from elsewhere (Back, a link, "Afficher plus"): the page follows it. While its own
// changes are on their way, an address that is already behind is ignored
watch(
  () => route.query,
  (query) => {
    const read = readShopQuery(query, props.door)
    if (writing > 0 && JSON.stringify(writeShopQuery(read, props.door)) !== JSON.stringify(writeShopQuery(filters.value, props.door))) return
    filters.value = read
  },
)
const clear = () => apply({ ...readShopQuery({}, props.door), sort: applied.value.sort })
const moreQuery = computed(() => writeShopQuery({ ...applied.value, shown: applied.value.shown + SHOP_LIMITS.page }, props.door))

// ——— Titles and words
const pageName = computed(() => t({ men: 'page.men', women: 'page.women', drop: 'page.newDrop' }[props.door]))
const title = computed(() => (props.door === 'drop' && shop.value?.drop?.name) || pageName.value)
const intro = computed(() => {
  const drop = props.door === 'drop' ? shop.value?.drop : null
  return drop ? (language.value === 'en' && drop.introEn) || drop.introFr : ''
})
const sizesText = computed(() => {
  const list = applied.value.sizes.map((size) => size.toUpperCase())
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} ${t('shop.or')} ${list.at(-1)}` : (list[0] ?? '')
})
const count = computed(() => {
  const n = view.value.total
  return applied.value.sizes.length ? t('shop.countInSizes', { n, sizes: sizesText.value }, n) : t('shop.count', { n }, n)
})
const sorts = computed(() => (props.door === 'drop' ? (['drop', 'new', 'price-up', 'price-down'] as const) : (['new', 'price-up', 'price-down'] as const)))
// Nothing on sale behind a door: the other doors are offered
const otherDoors = computed(() => (props.door === 'men' ? ['femme'] : props.door === 'women' ? ['homme'] : ['homme', 'femme']))
const doorLabel = (name: string) => t(name === 'homme' ? 'page.men' : 'page.women')

// ——— Nouveau drop: the announced drop while none is shown, and the release without reloading
const release = props.door === 'drop' ? useNextDrop() : null
const countdown = release ? useCountdown(release.next) : null
const next = computed(() => release?.next.value ?? null)
if (release) {
  useReleaseRetries({ zero: release.zero, refreshNext: release.refresh, refresh, current: () => shop.value?.drop?.name ?? null })
}

// ——— The phone's panel: a modal dialog keeps the focus inside, and Escape closes it
const panel = useTemplateRef<HTMLDialogElement>('panel')
const panelOpen = ref(false)
async function openPanel() {
  panelOpen.value = true
  await nextTick()
  panel.value?.showModal()
}
function closePanel() {
  panel.value?.close()
  panelOpen.value = false
}

// ——— The page's description, and the picture shared with its link
const description = computed(() => intro.value || t({ men: 'shop.metaMen', women: 'shop.metaWomen', drop: 'shop.metaDrop' }[props.door]))
const image = computed(() => view.value.cards[0]?.colour.photo?.urls.large)
useSeoMeta({
  description: () => description.value,
  ogTitle: () => `${title.value} · TUNIVIBE`,
  ogDescription: () => description.value,
  ogImage: () => image.value,
})
useHead({
  title: () => `${title.value} · TUNIVIBE`,
  // Without JavaScript, the phone shows the filters in the page and the form's own button
  noscript: [{ innerHTML: '<style>.shop__side{display:flex!important}.shop__toggle{display:none!important}.shop__apply{display:inline-flex!important}</style>' }],
})
</script>

<template>
  <section class="shop">
    <nav class="shop__crumbs" :aria-label="t('shop.crumbs')">
      <ol>
        <li><NuxtLink :to="localePath('index')">{{ t('shop.home') }}</NuxtLink></li>
        <li aria-hidden="true">{{ ' / ' }}</li>
        <li aria-current="page">{{ pageName }}</li>
      </ol>
    </nav>
    <header class="shop__head">
      <h1 class="shop__title">{{ title }}</h1>
      <p v-if="intro" class="shop__intro">{{ intro }}</p>
    </header>

    <!-- No answer: the shop isn't answering (also while it tries again) -->
    <div v-if="!shop" class="shop__state">
      <p>{{ t('shop.down') }}</p>
      <TvButton variant="secondary" size="md" :aria-busy="pending" :disabled="pending" @click="refresh">{{ t('shop.retry') }}</TvButton>
    </div>

    <div v-else-if="door === 'drop' && !shop?.drop" class="shop__state">
      <template v-if="next && countdown">
        <p class="shop__next">
          <span>{{ t('shop.nextDrop') }}</span>
          <b>{{ next.name }}</b>
          <span>{{ formatDropMoment(next.releaseAt, language, 'long') }}</span>
          <time :datetime="next.releaseAt">{{ formatTimeLeft(countdown.left.value, language) }}</time>
        </p>
      </template>
      <p v-else>{{ t('shop.noDrop') }}</p>
      <p class="shop__doors">
        <NuxtLink v-for="name in ['homme', 'femme']" :key="name" :to="localePath(name)">{{ doorLabel(name) }}</NuxtLink>
      </p>
    </div>

    <div v-else-if="!shop?.hoodies.length" class="shop__state">
      <p>{{ t('shop.nothingHere') }}</p>
      <p class="shop__doors">
        <NuxtLink v-for="name in otherDoors" :key="name" :to="localePath(name)">{{ doorLabel(name) }}</NuxtLink>
      </p>
    </div>

    <div v-else class="shop__body">
      <ShopFilters id="shop-filters" class="shop__side" :door="door" :view="view" prefix="side" @change="apply" />

      <div class="shop__main">
        <div class="shop__bar">
          <TvButton class="shop__toggle" variant="secondary" size="md" @click="openPanel">
            <TvIcon name="filter" :size="20" />
            {{ t('shop.filterAndSort') }}
          </TvButton>
          <p class="shop__count" aria-live="polite">{{ count }}</p>
          <div class="shop__sortbox">
            <label for="shop-sort">{{ t('shop.sort') }}</label>
            <select id="shop-sort" name="sort" form="shop-filters" @change="apply({ sort: ($event.target as HTMLSelectElement).value as ShopFilters['sort'] }, true)">
              <!-- `selected` on the option, so the page drawn by the server shows the sort too -->
              <option v-for="sort in sorts" :key="sort" :value="sort" :selected="sort === applied.sort">{{ t(`shop.sorts.${sort}`) }}</option>
            </select>
          </div>
        </div>

        <ShopEmpty v-if="!view.total" :view="view" @change="apply" @clear="clear" />
        <ul v-else class="shop__grid">
          <li v-for="card in view.cards" :key="card.hoodie.slug">
            <HoodieCard
              :hoodie="cardOf(card)"
              :sizes="card.colour.sizes"
              :is-new="door !== 'drop' && card.hoodie.isNew"
              :to="hoodiePath(card.hoodie.slug, card.colour.key)"
              :quick-add="{ colour: card.colour.key }"
            />
          </li>
        </ul>

        <div v-if="view.hasMore" class="shop__more">
          <TvButton :as="NuxtLink" variant="secondary" size="md" :to="{ query: moreQuery }" replace>{{ t('shop.more') }}</TvButton>
          <span class="shop__shown">{{ t('shop.shownOf', { shown: view.cards.length, total: view.total }) }}</span>
        </div>
      </div>
    </div>

    <dialog ref="panel" class="shop__panel" :aria-label="t('shop.filterAndSort')" @keydown.esc.prevent="closePanel" @cancel.prevent="closePanel">
      <template v-if="panelOpen">
        <div class="shop__panel-head">
          <h2>{{ t('shop.filterAndSort') }}</h2>
          <button class="shop__panel-close" type="button" :aria-label="t('shop.close')" @click="closePanel">
            <TvIcon name="close" />
          </button>
        </div>
        <ShopFilters class="shop__panel-body" :door="door" :view="view" prefix="panel" panel @change="apply" />
        <p class="shop__live" aria-live="polite">{{ count }}</p>
        <div class="shop__panel-foot">
          <button class="shop__panel-clear" type="button" @click="clear">{{ t('shop.clearAll') }}</button>
          <TvButton class="shop__show" size="md" @click="closePanel">{{ t('shop.show', { n: view.total }, view.total) }}</TvButton>
        </div>
      </template>
    </dialog>
  </section>
</template>

<style scoped>
/* From the design's Shop-v2 and Shop-phone-v2 (features/shop.md) */
.shop {
  box-sizing: border-box;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: 8px var(--tv-gutter) var(--tv-section-space);
  container-type: inline-size;
}

.shop__crumbs ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
  margin: 0;
  padding: 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
  list-style: none;
}

.shop__crumbs a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
}

.shop__crumbs [aria-current='page'] {
  color: var(--tv-text);
}

.shop__head {
  margin: 8px 0 32px;
}

.shop__title {
  margin: 0;
  padding-bottom: 0.12em;
  font-family: var(--tv-font-display);
  font-size: var(--tv-size-page-title);
  font-weight: 400;
  line-height: 1.05;
  overflow-wrap: anywhere;
}

.shop__intro {
  max-width: 60ch;
  margin: 8px 0 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-lead);
}

.shop__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  padding: 48px 0;
  border-top: 1px solid var(--tv-divider);
}

.shop__state p {
  margin: 0;
  font-size: var(--tv-size-lead);
}

.shop__next {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.shop__next span:first-child {
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.shop__next b {
  font-size: var(--tv-size-section);
  overflow-wrap: anywhere;
}

.shop__next time {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.shop__doors {
  display: flex;
  gap: 24px;
}

.shop__doors a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-underline-offset: 7px;
  text-decoration-thickness: 2px;
}

.shop__body {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 40px 48px;
}

.shop__side {
  display: none;
  flex: 0 0 260px;
  max-width: 100%;
}

.shop__main {
  flex: 1 1 560px;
  min-width: 0;
}

.shop__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 24px;
}

.shop__toggle {
  gap: 10px;
}

.shop__count {
  margin: 0;
  color: var(--tv-text-muted);
}

.shop__sortbox {
  display: none;
  align-items: center;
  gap: 12px;
}

.shop__sortbox label {
  font-size: var(--tv-size-small);
  font-weight: 600;
}

.shop__sortbox select {
  box-sizing: border-box;
  min-width: 200px;
  height: 48px;
  padding: 0 12px;
  border: 1px solid var(--tv-text);
  border-radius: var(--tv-radius);
  background: var(--tv-page);
  color: var(--tv-text);
  font: inherit;
  cursor: pointer;
}

.shop__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 28px 12px;
  margin: 0;
  padding: 20px 0 0;
  border-top: 1px solid var(--tv-divider);
  list-style: none;
}

.shop__more {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: 48px;
}

.shop__shown {
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

@container (min-width: 600px) {
  .shop__grid {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 40px 24px;
    padding-top: 24px;
  }
}

@container (min-width: 880px) {
  .shop__side {
    position: sticky;
    top: calc(var(--tv-band, 0px) + 97px);
    display: flex;
  }

  .shop__sortbox {
    display: flex;
  }

  .shop__toggle {
    display: none;
  }
}

/* ——— The phone's panel */
.shop__panel {
  box-sizing: border-box;
  width: 100%;
  max-width: none;
  height: 100%;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: var(--tv-page);
  color: var(--tv-text);
}

.shop__panel[open] {
  display: flex;
  flex-direction: column;
}

.shop__panel::backdrop {
  background: color-mix(in srgb, var(--tv-black) 40%, transparent);
}

.shop__panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 8px 8px var(--tv-gutter);
  border-bottom: 1px solid var(--tv-divider);
}

.shop__panel-head h2 {
  margin: 0;
  font-size: var(--tv-size-lead);
}

.shop__panel-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
}

.shop__panel-body {
  flex: 1;
  overflow-y: auto;
  padding: 24px var(--tv-gutter);
  overscroll-behavior: contain;
}

.shop__panel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px var(--tv-gutter) calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--tv-divider);
}

.shop__panel-clear {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 7px;
  text-decoration-thickness: 2px;
  cursor: pointer;
}

.shop__show {
  flex: 1;
  max-width: 260px;
}

.shop__live {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>

<style>
/* The page behind the open panel doesn't scroll */
html:has(dialog.shop__panel[open]) {
  overflow: hidden;
}
</style>
