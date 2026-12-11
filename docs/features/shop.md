# Shop

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-12

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The pages where customers browse the hoodies on sale: **Nouveau drop**, **Homme** and **Femme**, with filters and sorting, as in the design's shop.

### Why

The home page shows four hoodies of the current drop. Everything else on sale, the rest of the drop, the hoodies left from earlier drops and the hoodies without a drop, is only reachable through the shop. Customers who know what they want (a size, a colour, a price) find it here.

### Who uses it

Customers, mostly on a phone: from the menu, from the home page ("Voir tout le drop", Homme / Femme), and from links shared on Instagram.

### User stories

- As a *customer*, I want to see every hoodie on sale for men or for women, so that I can choose.
- As a *customer*, I want to see only what exists in my size, so that I don't fall in love with a sold-out piece.
- As a *customer*, I want to see the whole current drop in the order the team chose.
- As a *customer*, I want to send a friend a link to exactly what I'm looking at.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - One shop page, reached through three doors: `/fr/nouveau-drop`, `/fr/homme`, `/fr/femme` (and `/en/new-drop`, `/en/men`, `/en/women`), as in the design's `Shop-v2-light`, `Shop-phone-v2-light`, `Shop-phone-filters-v2-light` and `Shop-empty-v2-light`.
  - Filters (category, size, colour, price, sold-out pieces), sorting, and "Afficher plus".
  - One public API route that gives the shop the hoodies on sale, through the one rule of [drops](drops.md#which-hoodies-are-on-sale).
- **Not in this feature:**
  - The hoodie page: its own feature, next. The cards link to its address, which shows a placeholder until then ([home](home.md#addresses)).
  - Adding to the bag from a card (the design's size buttons on cards): with the Bag.
  - A page with every hoodie, men's and women's together: the menu has no door for it.
  - Search (Phase 4), reviews, discounts (Phase 3).
- **It would be a failure if:** a hoodie that isn't on sale could be seen or found in the shop or its data; a filter showed a hoodie that doesn't exist in the chosen size; a customer couldn't get back to where they were after opening a hoodie; the filters were slow on a phone.

### Approaches

Choices made with the owner on 2026-12-11:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| What "Nouveau drop" is | The same shop, showing only the current drop; or a page of its own for the drop | **The same shop:** one page to build, it follows the design, and the three doors look and work alike. |
| The rest of the shop | As proposed: the calls below | **Approved as proposed** ("Looks right"). |

How it is built *(my calls)*:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| Where the filtering happens | The API filters and pages for every click; or one answer per page, filtered in the store | **One answer per page:** the API gives every hoodie on sale behind that door; one function filters, sorts and pages them, on the server's first drawing and then in the browser. Filters answer at once, without a request per click. Right for dozens of hoodies; above about 200 on sale behind one door, move the filtering to the API. |
| How the page is drawn | Like the home page: rendered by the store's server from the API | **The same:** the page arrives complete, with the filters of its address already applied. |

### How it works

```
Accueil / Homme
Homme                                                          27 pièces
┌ Filtres ───────────┐
│ Catégorie          │   [card]  [card]  [card]
│ (•) Homme  ( ) Femme│
│ Taille             │   [card]  [card]  [card]
│ [XS][S][M][L][XL]  │
│ Couleur            │   …
│ ( ) ● Noir         │
│ ( ) ● Blanc        │             Afficher plus  (12 sur 27)
│ Prix (TND)         │
│ [De ] [À  ]        │
│ [x] Masquer les    │
│     pièces épuisées│
│ Tout effacer       │   Trier : Nouveautés ▾
└────────────────────┘
```

**The three doors** *(owner's choice: the same shop)*

| Page | Shows | Title and words above the grid | Sorted at first by |
|------|-------|-------------------------------|--------------------|
| Homme | Every hoodie on sale for men or for everyone ("Mixte") | "Homme" | Nouveautés |
| Femme | Every hoodie on sale for women or for everyone | "Femme" | Nouveautés |
| Nouveau drop | The hoodies on sale of the drop the store shows ([drops](drops.md)) | The drop's name, and its sentence (English when written, otherwise French) | L'ordre du drop |

- The hoodies of earlier drops stay under Homme and Femme until the last piece ([D-026](../decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)).
- **No drop shown yet:** Nouveau drop says "Pas de drop en ce moment." with links to Homme and Femme. If a drop is announced, it shows its name, its moment and the time left, as in the [band](home.md#the-band): never its hoodies.
- **At zero,** a Nouveau drop page that is open asks again, exactly as the home page does ([home](home.md#the-band): 0, 5, 15, 30 and 60 seconds, a failed try keeps what is shown), and shows the new drop without reloading.

**The filters** (as in the design: a column on the left from about 880px wide; on smaller screens, "Filtrer et trier" opens them in a full-screen panel with "Afficher N pièces" and "Tout effacer")

- **Catégorie:** on Homme and Femme, "Homme" and "Femme" are links to the two pages, the current one marked. On Nouveau drop: "Tout le drop", "Homme", "Femme", which filter the drop's hoodies (Mixte ones under both). *(my call: the menu has no "all hoodies" page)*
- **Couleur:** the colours of the hoodies behind this door, each with its swatch. Several can be chosen: the hoodies that come in one of them.
- **The shop follows the chosen colour** *(my call, from [D-025](../decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock): each colour has its own photos, so the customer sees the colour they order)*. With colours chosen, each hoodie is looked at only in those of its colours; without, in all of them. The size and sold-out filters, the order, and the card all use those colours: with "Noir" and "M", a hoodie shows only if its black M has a piece left, and its card shows the black photos and the black sizes.
- **Taille:** the sizes that hoodies behind this door come in, from XS to XXL. Choosing one or several shows the hoodies that still have at least one piece in one of those sizes, in the colours looked at. The count then reads "4 pièces en taille M" (several sizes: "4 pièces en taille M ou L").
- **Prix (TND):** "De" and "À", whole dinars; either can stay empty. A price outside the range hides the hoodie. The bounds are in whole dinars: "À 89" keeps a hoodie at 89,500 TND *(my call)*.
- **Masquer les pièces épuisées:** hides the hoodies with no piece left in the colours looked at. Off at first.
- **Filters add up:** a hoodie must match each kind of filter chosen. "Tout effacer" removes them all, not the sort.

**Sorting:** "Nouveautés" (the most recently seen by customers first, [drops](drops.md#data): `firstSeen`), "Prix croissant", "Prix décroissant", and on Nouveau drop "L'ordre du drop" (the team's order, the page's first sort there). **Sold-out hoodies always come last,** in whichever sort, sold out meaning in the colours looked at *(my call: what can be bought comes first)*.

**The cards** are the home page's ([home](home.md#the-drop)): photo, second photo on pointing, the line on the brand's label, name, price, colour dots, "Épuisé". They show the first of the colours looked at (the hoodie's first colour when no colour is chosen): its photos, its sizes, "Épuisé" when that colour has nothing left. The card's link then opens the hoodie in that colour (`/fr/hoodie/<slug>?colour=noir`; the hoodie page reads it when it is built). In addition:

- **"Nouveau"** at the top left of the photo, on Homme and Femme only: the hoodies of the drop the store shows, and the hoodies without a drop during their first 14 days on sale *(my call)*. Not on Nouveau drop, where every hoodie is new. A hoodie with no stock shows "Épuisé" instead.
- **The sizes in stock** of the colour shown, in small letters under the price ("XS S M L XL"), a size with no piece left crossed out; "Épuisé dans toutes les tailles" when that colour has nothing left. On a phone the sizes aren't shown, as in the design.

**More hoodies:** the first 12, then "Afficher plus" adds 12 more, with "12 sur 27" next to it *(my call: 12 fills rows of 2, 3 and 4)*. The server draws as many as the address says (`shown`), so going back finds the same hoodies.

**On a phone,** the filters in the panel apply at once behind it, the panel's button counts the result ("Afficher 7 pièces") and closes it *(my call)*.

**Between Homme and Femme,** the category links keep the other filters and the sort; a colour or size the other page doesn't have is simply ignored *(my call)*.

**The address keeps the view** *(my call)*: the filters, the sort and how many hoodies are shown are in the address, with the same keys in both languages: `?size=M,L&colour=noir&min=60&max=120&available=1&sort=price-up&shown=24`. A shared link opens exactly that view; going back from a hoodie finds it again; the language switch keeps it. Values that don't exist (a colour nobody has) are ignored. The first view has no keys.

**Nothing matches:** "Aucune pièce ne correspond à ces filtres." and "Retire un des filtres ci-dessous, ou efface-les tous pour voir toutes les pièces.", then one button per chosen filter to remove it ("Taille M ×", "Noir ×", "60 – 120 TND ×", "En stock seulement ×"), and "Tout effacer", as in the design's `Shop-empty-v2`.

**Nothing on sale behind a door** (for example Femme before the first women's hoodie): "Pas encore de hoodies ici." with a link to the other page, and no filters.

### Texts

| French | English |
|--------|---------|
| Accueil / Homme · Femme · Nouveau drop | Home / Men · Women · New drop |
| N pièces · N pièces en taille M (ou L) · 1 pièce | N pieces · N pieces in size M (or L) · 1 piece |
| Filtrer et trier · Afficher N pièces · Tout effacer · Fermer | Filter and sort · Show N pieces · Clear all · Close |
| Catégorie · Tout le drop · Taille · Couleur · Prix (TND) · De · À · Masquer les pièces épuisées | Category · The whole drop · Size · Colour · Price (TND) · From · To · Hide sold-out pieces |
| Trier · Nouveautés · Prix croissant · Prix décroissant · L'ordre du drop | Sort · Newest · Price: low to high · Price: high to low · The drop's order |
| Nouveau · Épuisé · Épuisé dans toutes les tailles | New · Sold out · Sold out in every size |
| Afficher plus · 12 sur 27 | Show more · 12 of 27 |
| Aucune pièce ne correspond à ces filtres. · Retire un des filtres ci-dessous, ou efface-les tous pour voir toutes les pièces. · En stock seulement | No pieces match these filters. · Remove one of the filters below, or clear them all to see every piece. · In stock only |
| Pas de drop en ce moment. · Pas encore de hoodies ici. · La boutique ne répond pas pour l'instant. Réessaie dans un moment. · Réessayer | No drop right now. · No hoodies here yet. · The shop isn't answering right now. Try again in a moment. · Try again |

### Data

No new table.

### API

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/store/hoodies?for=men\|women\|drop` | Anyone | Every hoodie on sale behind that door, the shown drop (for `drop`), the next announced drop and `now` |

- Public, read only, `Cache-Control: no-store`, every hoodie through `onSale(now)`, like the [home routes](home.md#api). `for` is checked with a Zod schema; anything else answers 400.
- **The answer:** `now`; `drop` (the shown drop's name and sentences, `null` when none); `next` (the announced drop, as in the home route, never its hoodies); `hoodies`, each with `slug`, `name`, `priceMillimes`, `line`, `audience`, `seenAt` (`firstSeen`, the moment it was first seen), `dropPosition` (only for `drop`), `isNew`, and `colours`: each colour in the hoodie's order with its `key` (the shared colour's `nameKey`, also used in the address), French and English names, hex, its first two photos, and its `sizes`: every size the hoodie comes in, in order, each with whether that colour has a piece left.
- **Which hoodies:** `men` = audience men or unisex; `women` = women or unisex; `drop` = the shown drop's hoodies, empty when no drop is shown. All in the shown drop's order then the most recently seen first, as on the home page; the store sorts again.
- The filtering, sorting and paging is one pure function in the store, used by the server's first drawing and by the browser.

### Web store

- The three existing pages (`pages/nouveau-drop.vue`, `homme.vue`, `femme.vue`) become one shop component with their door; the placeholders go.
- The shop reads the address's filters on the server and in the browser, and writes them back with `router.replace` (no new history entry for each click; "Afficher plus" too).
- The page's title and description: "Homme · TUNIVIBE", "Femme · TUNIVIBE", "Drop 001 · TUNIVIBE".

### Rules, edge cases and errors

- **A Mixte hoodie** is under Homme and under Femme, and under both categories on Nouveau drop.
- **The API can't be reached** (or takes longer than the store's 2.5 seconds, [home](home.md)): the page shows its title and "La boutique ne répond pas pour l'instant. Réessaie dans un moment." with a "Réessayer" button, never "Pas encore de hoodies ici." (which would be untrue) and never an error page.
- **A size the hoodie doesn't come in** never counts as "in stock".
- **A price filter with "De" above "À"** is read as the two swapped.
- **The release, while the page is open:** see the three doors above. The hoodies of the new drop appear on Homme and Femme too after the next visit; an open Homme or Femme page isn't refreshed *(my call: the band says the drop is out)*.
- **Long texts:** an 80-character hoodie name and line wrap in the card; a 60-character drop name wraps in the title. Nothing widens a 360px screen.
- **Reduced motion:** no animation beyond the instant state changes; the panel appears without sliding.
- **Without JavaScript:** the page drawn by the server shows the first hoodies of the address's view (`shown`, 12 by default); the filters are a form that reloads the page (GET), so they still work.
- **Keyboard:** every filter is a native control (checkbox, radio, number field, select) with its label; the count is announced politely when it changes; the phone panel keeps the focus inside while open and Escape closes it.

### Security and permissions

- Public and read only. Only hoodies on sale; of the next drop only what was announced.

### Testing

- **API:** each door's hoodies (Mixte in both; the drop's only for `drop`, empty without a shown drop); a hoodie in a drop not out yet, a draft and a hoodie of an ended drop with no stock (still listed, sold out); `sizes` and their stock across colours; `isNew` (shown drop, 14 days without a drop, not after); `for` missing or wrong: 400; `no-store`.
- **The shop's function:** every filter alone and together; a size in stock in one colour and not in the chosen one (hidden); several colours; the card's colour; price bounds, empty, swapped and "À 89" with 89,500; sold-out last in every sort; drop order; 12 then 24; unknown values ignored; the address read and written back.
- **Store, components:** the three doors and their titles; category links and the drop's category filter; the count texts; "Nouveau" and "Épuisé"; sizes crossed out; nothing matches, with its removable filters; nothing on sale; the API down; the phone panel (open, apply, clear, Escape); English.
- **End to end:** `/fr/homme?size=M` drawn by the server with only hoodies in size M; the form working without JavaScript.
- **By hand:** at 1440, 1024, 820, 390 and 360; a real phone; going into a hoodie and back keeps the view.

### Left to the builder

How the shop component is split; the exact widths between the design's breakpoints; whether "Afficher plus" moves the focus to the first new card (it should not jump the page).

### Open questions

- None blocking.

---

## 3. Shipped

- **Shipped on:** 2026-12-12 (branch `feature/shop`)
- **What changed from the design:**
  - **The card shows the first colour looked at that still has a piece** (in a chosen size), not simply the first one, and says "Épuisé" only when every colour looked at has nothing left: a hoodie sold out in black but not in white shows its white photo, never "Épuisé".
  - **The price applies when leaving its field or pressing Enter,** not at every key: typing "120" never filters on "1".
  - **A filter change shows the first 12 again;** the sort and "Afficher plus" keep what is shown.
  - **Texts added:** "Prochain drop" above the announced drop, "Dès 60 TND" and "Jusqu'à 120 TND" when only one price bound is chosen, "Retirer : …" read out on each filter's button, and "Appliquer", the form's button without JavaScript.
  - **"Nouveau" is a burgundy tag** on bone, the design's red tag in the brand's palette ([D-024](../decisions.md#d-024--the-palette-is-burgundy-and-bone)). The filter button has the design's icon, now `filter` in the shared icons.
  - **On narrow cards** (the phone's two columns), the line's label is smaller and the price sits under the name, as in the design's shop cards.
  - **The page's description:** the drop's sentence on Nouveau drop; on Homme and Femme, "Les hoodies pour homme : choisis ta taille, ta couleur et ton prix." (and for femme).
  - **Found while building, now tested:** two quick filter clicks lost the first one (the page now keeps its own filters); a page drawn by the server lost its hoodies when the browser's first try failed, and so did the home page (both now fall back on the page's own answer).
  - **Found in the final review, now tested:** arriving from a link, the page said "Pas encore de hoodies ici." until its answer came, and so did "Réessayer" while it tried (the page now waits for its answer, and keeps saying the shop is down while it tries again); a shared link with a sort showed "Nouveautés" in the list, so the form without JavaScript lost the sort; "De 120" and "À 60" typed in the page showed nothing instead of being swapped; the count wasn't read out inside the phone's panel.
- **Checked by hand** on a separate copy (its own database, 33 stand-in hoodies, uncommitted stand-in photos) at 1440, 1024, 820, 390 and 360: every filter, the colour rule with a hoodie sold out in black M but not in white M, "Afficher plus" then a hoodie and back (24 hoodies, the same place), the phone's panel (focus, Escape, the page behind not scrolling), nothing matching, and a drop planned a few minutes ahead coming out on an open Nouveau drop page without reloading.
- **Modules:** [web-shop](../modules/web-shop.md), [api-store](../modules/api-store.md), [web-home](../modules/web-home.md), [schemas](../modules/schemas.md), [ui](../modules/ui.md)
