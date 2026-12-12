# Web store: Hoodie page

> **Location:** `apps/web/app/pages/hoodie/[slug].vue`, `app/components/hoodie/`, `app/composables/useHoodie.ts`, `app/utils/hoodie.ts` · **Features:** [features/hoodie-page.md](../features/hoodie-page.md), [features/bag.md](../features/bag.md) · **Last updated:** 2026-12-12

## Responsible for

The page of one hoodie at `/fr/hoodie/<slug>` and `/en/hoodie/<slug>`: the photos of the chosen colour (`HoodieGallery`), the name, line, price and "En bref", the colour and size choice and "Ajouter au sac" (`HoodieChoice`), the folded sections (`HoodieSections`), "Tu aimeras aussi" (`HoodieAlso`), the phone's bar (`HoodieBar`); its description and search engines' data; "not on sale" (404) and "the shop isn't answering".

## Not responsible for

- Deciding what is on sale and what "Tu aimeras aussi" shows: the [API](api-store.md) (`GET /api/store/hoodies/:slug`).
- The bag itself: the [bag](web-bag.md). The page calls `useBag().add` on `HoodieChoice`'s `add` (emitted once a size is chosen, also from the phone's bar) and opens the panel.
- The store's general "page not found": the help pages feature; until then the hoodie page draws its own, with the status 404.

## Depends on

[API: Store](api-store.md), [`@tunivibe/schemas`](schemas.md) (`StoreHoodiePage`, `formatPrice`), [`@tunivibe/ui`](ui.md) (`TvButton`, `TvTape`, `TvIcon` with `cash`, `delivery`, `returns`), the shop's [`HoodieCard` and `cardOf`](web-shop.md), the home page's "Bon à savoir" texts (`home.facts`), the languages module (the canonical address, the language switch).

## Watch out for

- **The colour is the page's own state, written to the address** (`?colour=<key>`, `router.replace`), so a shared link and the language switch keep it; it follows the address only when it changes from elsewhere. `chooseColour` opens on the address's colour, otherwise the first with a piece left, otherwise the first. Changing colour keeps the size only when the new colour has a piece in it (`sizeAfterColour`).
- **The colours stay under the finger:** on a phone the photos are above them and two colours can have a different number of photos; `pickColour` measures the colours before the change and scrolls by the difference after. Measure before changing the colour: the gallery is drawn before `HoodieChoice`, so a watcher there sees the new height already.
- **The colours are buttons of a GET form** (`name="colour"`): without JavaScript each opens its colour's address.
- **`useHoodie` is awaited:** the page is drawn with its answer. A 404 or 400 answer is "not on sale" (the server sets the status 404); a network error or the 2.5-second limit is "down" and keeps what the page shows (the page's own answer, `useNuxtData`).
- **The page is keyed by its slug** (`definePageMeta`), so going from one hoodie to another draws the new one.
- **The hoodie's texts stay French on the English page,** marked `lang="fr"` (D-015). An empty section isn't shown; "Livraison et retours" shows the home page's placeholders until the owner gives the facts.
- **The phone's bar** appears once the page's button has scrolled above the screen (an `IntersectionObserver`), and the body keeps 81px at its bottom on a phone so the bar never covers the footer.
- **Search engines:** schema.org's `Product` in a JSON script (`<` escaped), the description from "En bref", the colour's first photo; its address is built from the store's own (`NUXT_PUBLIC_I18N_BASE_URL`, the canonical link's), never from the request: behind the live site's proxy that would be `http://`. The canonical address, written by the languages module, has no colour.
- **The title says nothing untrue:** the hoodie's name when shown, "Ce hoodie n'est pas en vente." only for a 404, "TUNIVIBE" while the shop isn't answering.
- **The sizes as this customer sees them** (`asSeen` in the page): a size they hold in their bag is never crossed out for them, though the server draws it sold out; a size refused as `taken` is crossed out and unchosen at once, without reading the page again. A refused piece says why in the "Choisis ta taille." line (`problem`), cleared when the size or the colour changes, and in the phone's bar too when it is shown (the bar's copy is hidden from screen readers: the page's line reads it out). What was pressed is noted before asking the shop: if the customer chooses another size meanwhile, the size refused is the one crossed out, and the message isn't shown under the new choice.
- **A colour from the address** (Back, a link) keeps only a size it has: the language switch keeps the page (it is keyed by its slug), so Back can bring another colour while a size is chosen.
