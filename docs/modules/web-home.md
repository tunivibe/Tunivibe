# Web store: Home page

> **Location:** `apps/web/app/pages/index.vue`, `app/components/home/`, `app/home/media.ts`, `app/composables/useHome.ts`, `useScene.ts`, `app/utils/scene.ts` · **Features:** [features/home.md](../features/home.md) · **Last updated:** 2026-12-12

## Responsible for

The home page at `/fr/` and `/en/`: the first screen (with or without the brand's photo), the sentence, the drop, the lines, Homme / Femme, the film, Vu dans la rue, De près, Bon à savoir and Notre histoire; showing a new drop at zero without reloading; the page's description and sharing picture. The hoodie page's address (`/fr/hoodie/<slug>`), which shows a placeholder until its feature.

## Not responsible for

- The band, the footer's next drop and the header: the [frame](web-frame.md).
- Deciding what is on sale: the [API](api-store.md).

## Depends on

`GET /api/store/home` ([API: Store](api-store.md)), [`@tunivibe/schemas`](schemas.md) (types, `formatPrice`, `tunisParts`), [`@tunivibe/ui`](ui.md).

## Watch out for

- **The look and the motion come from the approved preview,** kept as [docs/plans/2026-12-11-home-preview.html](../plans/2026-12-11-home-preview.html). Compare with it before changing a size, a colour or a timing.
- **The brand's own photos and film** are described in `app/home/media.ts`, with their files in `public/home/`. A section without its media isn't rendered (the film, Vu dans la rue, De près) or uses its fallback (the first screen without a photo, the sides with the hoodies' photos, the story on dark brown). Never commit the preview's stand-ins: keep them in `public/home/standins/` (ignored by git) and point a local, uncommitted copy of `media.ts` at them to check the page by hand.
- **Motion runs through `useScene`:** one `requestAnimationFrame` loop per section, only while it is within a screen of the viewport, and never with reduced motion. Animate `transform`, `opacity` and `clip-path` only. `follow()` paces in real time, so 60 and 120 Hz screens feel the same.
- **With reduced motion nothing is pinned:** the lines switch with their bars, the film and De près sit in the page, the street photos swipe. Check this mode after any change to a pinned section.
- **Server and browser must draw the same thing.** The header knows the home page from the address; the footer's "Voir le drop" button is drawn in the browser only, because the page names its drop after the footer is drawn on the server.
- **In scoped styles `:global(a) .b` becomes `a`:** a rule for another component under a body class goes in a non-scoped `<style>`, as in `SiteHeader.vue`.
- **At zero** (`useNextDrop().zero`), the page asks again at 0, 5, 15, 30 and 60 seconds until its drop changes, then asks the band to update; also when it opens after zero (`useReleaseRetries`, shared with the shop's Nouveau drop). A failed try keeps what the page shows, also when the server drew it: `useHome` falls back on the page's own answer (`useNuxtData`).
- **The hoodie card** (`components/HoodieCard.vue`) is shared with the [shop](web-shop.md), which adds its sizes and "Nouveau"; check both pages after changing it.
- **The store gives up on the API after 2.5 seconds** (`useStoreApi`, no retry): a slow API must never hold a page, which is then drawn without the API's parts.
- **On a dark or burgundy ground, set `--tv-focus: var(--tv-page)`** on the section, so the keyboard's focus outline stays visible.
