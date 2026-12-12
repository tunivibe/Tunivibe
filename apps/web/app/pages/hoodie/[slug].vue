<script setup lang="ts">
import { formatPrice, type Size, type StoreHoodieDetail } from '@tunivibe/schemas'
import { TvButton, TvTape } from '@tunivibe/ui'
import { useBag } from '~/stores/bag'
import { bagProblemKey } from '~/utils/bag'
import { addLabelKey, chooseColour, doorsOf, hoodieJsonLd, sizeAfterColour } from '~/utils/hoodie'

/**
 * The hoodie page (features/hoodie-page.md): drawn on the server from `/api/store/hoodies/:slug`,
 * in the colour of its address. A hoodie that isn't on sale answers 404.
 */
definePageMeta({ key: (route) => String(route.params.slug) })

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const { page, state, pending, refresh } = await useHoodie(String(route.params.slug))

if (import.meta.server && state.value === 'notFound') {
  const event = useRequestEvent()
  if (event) setResponseStatus(event, 404)
}

// ——— The sizes as this customer sees them (features/bag.md): a size they hold in their bag is never sold out to
// them, though the server drew it so; a size just taken by someone else is crossed out at once
const bag = useBag()
const taken = ref(new Set<string>())
function asSeen(detail: StoreHoodieDetail): StoreHoodieDetail {
  return {
    ...detail,
    colours: detail.colours.map((one) => ({
      ...one,
      sizes: one.sizes.map((entry) => ({
        size: entry.size,
        inStock: bag.ownHeld(detail.slug, one.key, entry.size) > 0 || (entry.inStock && !taken.value.has(`${one.key}:${entry.size}`)),
      })),
    })),
  }
}
const hoodie = computed(() => (page.value ? asSeen(page.value.hoodie) : null))
const fromAddress = () => (typeof route.query.colour === 'string' ? route.query.colour : undefined)
const colourKey = ref(fromAddress())
const colour = computed(() => (hoodie.value ? chooseColour(hoodie.value, colourKey.value) : null))
const size = ref<Size | null>(null)
const english = computed(() => locale.value === 'en')
const colourName = computed(() => (colour.value ? (english.value ? colour.value.nameEn : colour.value.nameFr) : ''))

const choice = useTemplateRef<{ add(): void; button: HTMLElement | null; colours: HTMLElement | null }>('choice')

// The colour is written in the address, so a shared link or the language switch keeps it. On a phone the photos
// are above the colours and may change height: the colours stay where they were on screen, under the finger
let writing = 0
async function pickColour(key: string) {
  const next = hoodie.value?.colours.find((one) => one.key === key)
  if (!next || key === colour.value?.key) return
  const colours = choice.value?.colours ?? null
  const before = colours?.getBoundingClientRect().top
  size.value = sizeAfterColour(next, size.value)
  colourKey.value = key
  await nextTick()
  const after = colours?.getBoundingClientRect().top
  if (before !== undefined && after !== undefined && after !== before) window.scrollBy({ top: after - before, behavior: 'instant' })
  writing += 1
  try {
    await router.replace({ query: { ...route.query, colour: key } })
  } finally {
    writing -= 1
  }
}
watch(
  () => route.query.colour,
  () => {
    if (writing > 0) return
    colourKey.value = fromAddress()
    // Never a chosen size that the new colour has crossed out (Back, after the language switch kept the page)
    if (colour.value) size.value = sizeAfterColour(colour.value, size.value)
  },
)

// ——— "Ajouter au sac", and the phone's bar once the page's button has left the screen above
const barShown = ref(false)
let observer: IntersectionObserver | null = null
watch(
  () => choice.value?.button ?? null,
  (button) => {
    observer?.disconnect()
    if (!button || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver(([entry]) => {
      if (entry) barShown.value = !entry.isIntersecting && entry.boundingClientRect.top < 0
    })
    observer.observe(button)
  },
  { immediate: true, flush: 'post' },
)
onBeforeUnmount(() => observer?.disconnect())
// ——— Adding to the bag: it opens on success; otherwise the reason shows under the sizes
const problem = ref<string | null>(null)
watch([size, () => colour.value?.key], () => {
  problem.value = null
})
async function addToBag(from: HTMLElement | null) {
  if (!hoodie.value || !colour.value || !size.value) return
  // What was pressed: the customer may choose another size while the shop answers
  const tried = { colour: colour.value.key, size: size.value }
  const result = await bag.add(hoodie.value.slug, tried.colour, tried.size)
  if (!result) return bag.openPanel(from)
  if (result.reason === 'busy') return
  const unchanged = colour.value?.key === tried.colour && size.value === tried.size
  if (result.reason === 'taken' && !('own' in result && result.own)) {
    taken.value = new Set([...taken.value, `${tried.colour}:${tried.size}`])
    if (unchanged) size.value = null
  }
  if (!unchanged) return
  // Set after the size changes, which clears it
  await nextTick()
  problem.value = t(bagProblemKey(result))
}
const barLabel = computed(() => (size.value ? t('hoodie.bar', { colour: colourName.value, size: size.value.toUpperCase() }) : colourName.value))

// ——— For sharing and search engines: "En bref", the colour's first photo, and schema.org's Product.
// The page's main address (written by the languages module) has no colour
const siteAddress = String((useRuntimeConfig().public.i18n as { baseUrl?: string } | undefined)?.baseUrl || useRequestURL().origin).replace(/\/+$/, '')
const jsonLd = computed(() =>
  hoodie.value && colour.value
    ? // `<` escaped, so no text of the hoodie can close the script
      JSON.stringify(hoodieJsonLd(hoodie.value, colour.value, `${siteAddress}${route.path}`)).replace(/</g, '\\u003c')
    : null,
)
useSeoMeta({
  description: () => hoodie.value?.summary || undefined,
  ogTitle: () => (hoodie.value ? `${hoodie.value.name} · TUNIVIBE` : undefined),
  ogDescription: () => hoodie.value?.summary || undefined,
  ogImage: () => colour.value?.photos[0]?.urls.large,
})
useHead({
  title: () => (state.value === 'shown' && hoodie.value ? `${hoodie.value.name} · TUNIVIBE` : state.value === 'notFound' ? `${t('hoodie.notOnSale')} · TUNIVIBE` : 'TUNIVIBE'),
  script: () => (jsonLd.value ? [{ type: 'application/ld+json', innerHTML: jsonLd.value }] : []),
  // On a phone the bar covers the bottom of the page: room is kept for it
  bodyAttrs: { class: computed(() => (state.value === 'shown' ? 'has-hoodie-bar' : '')) },
})
</script>

<template>
  <div class="hoodie">
    <section v-if="state === 'notFound'" class="hoodie__state hoodie__missing">
      <h1 class="hoodie__title">{{ t('hoodie.notOnSale') }}</h1>
      <p class="hoodie__doors">
        <NuxtLink :to="localePath('homme')">{{ t('page.men') }}</NuxtLink>
        <NuxtLink :to="localePath('femme')">{{ t('page.women') }}</NuxtLink>
      </p>
    </section>

    <section v-else-if="state === 'down' || !hoodie || !colour" class="hoodie__state hoodie__down">
      <p>{{ t('shop.down') }}</p>
      <TvButton variant="secondary" size="md" :aria-busy="pending" :disabled="pending" @click="refresh">{{ t('shop.retry') }}</TvButton>
    </section>

    <template v-else>
      <nav class="hoodie__crumbs" :aria-label="t('shop.crumbs')">
        <ol>
          <li><NuxtLink :to="localePath('index')">{{ t('shop.home') }}</NuxtLink></li>
          <li aria-hidden="true">{{ ' / ' }}</li>
          <li>
            <template v-for="(door, index) in doorsOf(hoodie.audience)" :key="door">
              <template v-if="index">{{ ' · ' }}</template>
              <NuxtLink :to="localePath(door)">{{ t(door === 'homme' ? 'page.men' : 'page.women') }}</NuxtLink>
            </template>
          </li>
          <li aria-hidden="true">{{ ' / ' }}</li>
          <li aria-current="page">{{ hoodie.name }}</li>
        </ol>
      </nav>

      <section class="hoodie__main">
        <HoodieGallery :name="hoodie.name" :colour="colour" />
        <div class="hoodie__details">
          <div class="hoodie__head">
            <h1 class="hoodie__title">{{ hoodie.name }}</h1>
            <TvTape v-if="hoodie.line" class="hoodie__line" :text="hoodie.line" :size="34" lang="fr" />
            <p v-if="hoodie.line && hoodie.lineSource" class="hoodie__source" lang="fr">{{ hoodie.lineSource }}</p>
            <p class="hoodie__price">{{ formatPrice(hoodie.priceMillimes, english ? 'en' : 'fr') }}</p>
            <p v-if="hoodie.summary" class="hoodie__summary" lang="fr">{{ hoodie.summary }}</p>
          </div>
          <HoodieChoice
            ref="choice"
            :hoodie="hoodie"
            :colour="colour"
            :size="size"
            :problem="problem"
            @colour="pickColour"
            @size="size = $event"
            @add="addToBag(choice?.button ?? null)"
          />
          <HoodieSections :hoodie="hoodie" />
        </div>
      </section>

      <HoodieAlso :hoodies="page?.alsoLike ?? []" />

      <HoodieBar
        v-if="barShown"
        :label="barLabel"
        :price-millimes="hoodie.priceMillimes"
        :action="t(addLabelKey(hoodie, colour))"
        :disabled="!colour.sizes.some((entry) => entry.inStock)"
        :problem="problem"
        @add="choice?.add()"
      />
    </template>
  </div>
</template>

<style scoped>
/* From the design's Product-v2 and Product-phone */
.hoodie__crumbs ol,
.hoodie__main {
  box-sizing: border-box;
  max-width: var(--tv-content-width);
  margin: 0 auto;
}

.hoodie__crumbs ol {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 8px;
  padding: 8px var(--tv-gutter) 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
  list-style: none;
}

.hoodie__crumbs a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
}

.hoodie__crumbs [aria-current='page'] {
  color: var(--tv-text);
  overflow-wrap: anywhere;
}

.hoodie__main {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  align-items: start;
  gap: 40px 64px;
  padding: 16px var(--tv-gutter) var(--tv-section-space);
}

.hoodie__details {
  position: sticky;
  top: calc(var(--tv-band, 0px) + 97px);
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.hoodie__head {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hoodie__title {
  margin: 0;
  padding-bottom: 0.1em;
  font-family: var(--tv-font-display);
  font-size: clamp(40px, 3.6vw, 56px);
  font-weight: 400;
  line-height: 1.15;
  overflow-wrap: anywhere;
}

.hoodie__line {
  margin-top: 8px;
}

.hoodie__source {
  margin: 0;
  color: var(--tv-text-muted);
  font-size: var(--tv-size-small);
}

.hoodie__price {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
}

.hoodie__summary {
  max-width: 520px;
  margin: 0;
  color: var(--tv-text-muted);
}

.hoodie__state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 16px;
  box-sizing: border-box;
  max-width: var(--tv-content-width);
  margin: 0 auto;
  padding: var(--tv-section-space) var(--tv-gutter);
}

.hoodie__state p {
  margin: 0;
  font-size: var(--tv-size-lead);
}

.hoodie__doors {
  display: flex;
  gap: 24px;
}

.hoodie__doors a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: inherit;
  font-weight: 600;
  text-decoration-thickness: 2px;
  text-underline-offset: 7px;
}

/* On a phone the details follow the photos, and nothing stays in view */
@media (max-width: 879px) {
  .hoodie__details {
    position: static;
  }
}
</style>

<style>
/* Room for the phone's bar at the bottom of the hoodie page */
@media (max-width: 879px) {
  body.has-hoodie-bar {
    padding-bottom: 81px;
  }
}
</style>
