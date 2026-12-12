# Web store: Bag

> **Location:** `apps/web/app/stores/bag.ts`, `app/components/bag/`, `app/pages/sac.vue`, `app/utils/bag.ts`, the bag icon in `app/components/SiteHeader.vue` · **Features:** [features/bag.md](../features/bag.md) · **Last updated:** 2026-12-12

## Responsible for

The customer's bag in the store: the Pinia store that keeps it (`useBag`), the panel opened from the header (`BagPanel`, a modal `<dialog>`), the bag's page at `/fr/sac` and `/en/bag`, both drawing the same contents (`BagContents`, `BagLine`): the hold's countdown, the lines with − / + / Retirer, their states, the subtotal, "Commander" and the empty bag. The header's count on the bag icon. The messages for a refused piece (`bagProblemKey`).

## Not responsible for

- Holding pieces, the limits and what a bag may show: the [API](api-bag.md).
- The buttons that add: the [hoodie page](web-hoodie.md) ("Ajouter au sac" and the phone's bar) and the [shared card](web-shop.md) (the quick size buttons). They call `useBag().add` and open the panel.
- The checkout: until it exists, "Commander" only holds the bag again.

## Depends on

[API: Bag](api-bag.md), [`@tunivibe/schemas`](schemas.md) (`StoreBag`, `BAG_LIMITS`, `formatPrice`), [`@tunivibe/ui`](ui.md) (`TvButton`, `TvTape`, `TvIcon`), `useStoreApi().send`, `useServerClock` and `useTicker` (the countdown follows the server's clock).

## Watch out for

- **The bag is drawn in the browser only** (`<ClientOnly>` in the layout and on `/fr/sac`): the server never asks for it, so its pages never disagree with the browser. Without JavaScript the bag icon is a plain link to `/fr/sac`.
- **The secret lives in the browser's storage** (`tunivibe-bag`), drawn on the first add, never before: reading a bag that doesn't exist asks nothing. A 404 forgets it. The last bag known is kept too (`tunivibe-bag-last`): when the API doesn't answer, the panel shows it with "Réessayer", never an empty bag. A browser that refuses its storage keeps the bag as long as the page.
- **When the bag is read:** on every page load (the panel is in the layout), when the tab comes back into view, and when the panel or the page opens; opening also holds it again once its hold has ended (`show`). Never on a timer.
- **The holder's own sizes are never sold out to them:** the server counts the customer's own held pieces as sold out like anyone's, so the hoodie page and the cards add them back (`ownHeld`, held lines only). The hoodie page also crosses out a size refused as `taken` at once, without reading the page again.
- **The bag icon is a link of its own** (`NuxtLink` with `custom`): a router link would start going to `/fr/sac` before the click handler could stop it, and the page would change under the panel. The tests check that no navigation starts.
- **The panel** is 520px from the right from 880px wide, the whole screen below; its lines scroll between the countdown and the subtotal. The page behind doesn't scroll while it's open. Escape, the backdrop and "Continuer mes achats" close it and give the focus back to what opened it.
- **In the store's tests, Node 26's own `localStorage`** (empty without `--localstorage-file`) hides the test browser's: the bag's tests give the page an in-memory storage (`vi.stubGlobal`).
