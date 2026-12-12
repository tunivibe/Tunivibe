# Web store: Shop

> **Location:** `apps/web/app/components/shop/`, `app/pages/nouveau-drop.vue`, `homme.vue`, `femme.vue`, `app/utils/shop.ts`, `app/composables/useShop.ts`, `useReleaseRetries.ts`, `app/components/HoodieCard.vue` · **Features:** [features/shop.md](../features/shop.md), [features/bag.md](../features/bag.md) · **Last updated:** 2026-12-12

## Responsible for

The shop: one page (`ShopPage`) behind three doors, Nouveau drop, Homme and Femme (`/fr/nouveau-drop`, `/fr/homme`, `/fr/femme`; `/en/new-drop`, `/en/men`, `/en/women`). Its filters, sorting and "Afficher plus", kept in the page's address; the phone's "Filtrer et trier" panel; what it says when nothing matches, when nothing is on sale behind a door, when the API doesn't answer, and on Nouveau drop before a drop is out. The hoodie card shared with the home page (`HoodieCard`), with its quick size buttons (`quickAdd`), and the tries at a release shared with it (`useReleaseRetries`).

## Not responsible for

- Deciding what is on sale behind each door: the [API](api-store.md) (`GET /api/store/hoodies?for=men|women|drop`).
- The hoodie page, which `/fr/hoodie/<slug>?colour=<key>` opens in the card's colour: [its own module](web-hoodie.md).
- The bag the quick size buttons add to: the [bag](web-bag.md).

## Depends on

[API: Store](api-store.md), [`@tunivibe/schemas`](schemas.md) (the shop's types, `SHOP_LIMITS`, `formatPrice`), [`@tunivibe/ui`](ui.md) (`TvButton`, `TvIcon` with `filter`, `TvTape`), `useNextDrop` and `useCountdown` from the [frame](web-frame.md).

## Watch out for

- **One pure function does the work** (`viewShop` in `utils/shop.ts`): it filters, sorts and pages the door's hoodies, on the server's drawing and in the browser alike. `readShopQuery` and `writeShopQuery` turn the address into filters and back; the first view has no keys. A price range given backwards is put in order in one place, `withPriceInOrder`, whether it comes from the address or the form. Above about 200 hoodies behind one door, move the filtering to the API.
- **The shop follows the chosen colour** ([D-028](../decisions.md#d-028--one-shop-behind-three-doors-following-the-chosen-colour)): with colours chosen, a hoodie is looked at only in those of its colours, for the sizes, "sold out", the order and the card. The card shows the first colour looked at that still has a piece (in a chosen size), and opens the hoodie in it.
- **The page keeps its own filters** and writes them to the address with `router.replace`: each change builds on the last one at once, even before the address has caught up (two quick clicks would otherwise lose the first). It follows the address only when it changes from elsewhere: Back, a link.
- **The page's data carries every hoodie behind the door,** not only those shown, for the browser's filters. Only hoodies on sale ever reach it.
- **The page waits for its answer** (`await useShop(...)`, 2.5 seconds at most): it never says "Pas encore de hoodies ici." while the answer is on its way, and Back restores the scroll once the hoodies are drawn. Without an answer it says the shop isn't answering, also while "Réessayer" tries again.
- **A failed request keeps what the page shows,** also when the server drew it: `useShop` falls back on the page's own answer (`useNuxtData`), not on a variable of its own, which would be empty after the server's drawing. `useHome` does the same.
- **Without JavaScript the filters are a GET form** (the controls carry the address's keys; the sort list joins it with `form="shop-filters"`, and marks its option `selected`: a select's `value` isn't drawn by the server); a `<noscript>` style shows the filter column on phones and the form's "Appliquer" button. "Tout effacer" and "Afficher plus" are links.
- **The phone's panel is a native `<dialog>`** opened with `showModal()`: it keeps the focus inside, Escape closes it, and the page behind doesn't scroll (`html:has(dialog[open])`). The page's count is hidden behind it, so the panel has its own polite count for screen readers.
- **The card adapts to its own width** (a container query): under 260px, the line's label is smaller and the price goes under the name. The sizes line is hidden below 720px, as in the design.
- **The quick size buttons** (`quickAdd: { colour }`, given by the shop and "Tu aimeras aussi", not by the home page): the card is a frame (`div.card`) holding its link (`a.card__link`) and the strip, since buttons can't be inside a link. The strip shows the sizes in stock of the card's colour over the bottom of the photo, above the hoodie's line, while the card is pointed at or has the focus; it can't be clicked while unseen, and exists only with a mouse (`hover: hover`) and above 720px wide, where the card shows its sizes: on a touch screen a tap on the photo would land on a size. A refusal shows under the card (`card__problem`). A size the customer holds is never shown sold out to them.
- **In the store's tests, a link click doesn't navigate** (the test kit's router link): the tests check the link's address, then go there.
- **The router reports cancelled navigations to `afterEach` too:** the tests' `changes()` waits for a navigation that succeeded and leads somewhere new, and each page test waits until the test kit's own navigation to the page has landed, or it lands in the next test.
