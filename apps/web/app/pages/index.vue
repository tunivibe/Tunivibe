<script setup lang="ts">
import { homeMedia } from '~/home/media'

/**
 * The home page (features/home.md): the first screen, then a sheet that slides over it with
 * the sentence, the drop, the lines, Homme / Femme, the film, the street, the close-up, Bon à
 * savoir and the story. It runs by itself from `/api/store/home`.
 */
const { t } = useI18n()
const { home, refresh } = useHome()
const { next, zero, refresh: refreshNext } = useNextDrop()
// The page counts down too, so a release is seen even if the band isn't on screen
useCountdown(next)
const clock = useServerClock()
const shown = useState<string | null>('shown-drop', () => null)
const over = useState<boolean>('header-over', () => false)

// The footer and the band name the shown drop; the header is clear over the first screen
watchEffect(() => {
  shown.value = home.value?.shown?.name ?? null
})
over.value = true
useHead({ bodyAttrs: { class: 'is-home' } })

const sheet = useTemplateRef<HTMLElement>('sheet')
function onScroll() {
  if (sheet.value) over.value = sheet.value.getBoundingClientRect().top > 73
}
onMounted(() => {
  if (home.value) clock.learn(home.value.now)
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  over.value = false
})

// ——— At zero, the new drop is shown without reloading (features/home.md, "The band")
const RETRIES_S = [0, 5, 15, 30, 60]
let retries: ReturnType<typeof setTimeout>[] = []
// Also when the page opens after zero: the band reached it on another page
watch(
  zero,
  (reached) => {
    if (!reached || import.meta.server) return
    const before = home.value?.shown?.name ?? null
    let settled = false
    const settle = async () => {
      settled = true
      retries.forEach(clearTimeout)
      // The band leaves, or announces the next drop
      await refreshNext()
    }
    retries = RETRIES_S.map((seconds, index) =>
      setTimeout(async () => {
        if (settled) return
        await refresh()
        const changed = (home.value?.shown?.name ?? null) !== before
        // The drop didn't come out after a minute (nothing online): the page stays as it was
        if (changed || index === RETRIES_S.length - 1) await settle()
      }, seconds * 1000),
    )
  },
  { immediate: true },
)
onBeforeUnmount(() => retries.forEach(clearTimeout))

// ——— The page's description, and the picture shared with its link
const image = computed(
  () => home.value?.shown?.hoodies[0]?.photo?.urls.large ?? home.value?.latest[0]?.photo?.urls.large ?? homeMedia.top?.street.src ?? undefined,
)
useSeoMeta({
  title: () => t('home.metaTitle'),
  description: () => t('home.sentence.text'),
  ogTitle: () => t('home.metaTitle'),
  ogDescription: () => t('home.sentence.text'),
  ogImage: () => image.value,
})

const hoodiesOnSale = computed(() => (home.value?.shown?.hoodies.length ?? 0) + (home.value?.latest.length ?? 0) > 0)
</script>

<template>
  <div class="home">
    <HomeTop :media="homeMedia.top" :line="home?.lines[0]?.line ?? null" :shown-name="home?.shown?.name ?? null" :has-hoodies="hoodiesOnSale" />
    <div ref="sheet" class="home__sheet">
      <HomeSentence />
      <HomeDrop v-if="home && hoodiesOnSale" :drop="home.shown" :latest="home.latest" />
      <HomeLines v-if="home" :lines="home.lines" />
      <HomeSides :sides="home?.sides ?? { men: null, women: null }" :media="homeMedia.sides" />
      <HomeFilm :film="homeMedia.film" :shown-name="home?.shown?.name ?? null" />
      <HomeStreet :photos="homeMedia.street" />
      <HomeNear :media="homeMedia.near" :hoodie="home?.near ?? null" />
      <HomeFacts />
      <HomeStory :photo="homeMedia.story" />
    </div>
  </div>
</template>

<style scoped>
.home {
  --home-title: clamp(52px, 7.2vw, 112px);
  /* What a phone's address bar hides or frees at the bottom, for the pinned stages */
  --low: 0px;
}

@supports (height: 100lvh) {
  .home {
    --low: calc(100lvh - 100svh);
  }
}

/* Everything after the first screen slides over it */
.home__sheet {
  position: relative;
  z-index: 1;
  background: var(--tv-page);
}


@media (max-height: 540px) and (orientation: landscape) {
  .home {
    --home-title: clamp(40px, 16svh, 72px);
  }
}
</style>
