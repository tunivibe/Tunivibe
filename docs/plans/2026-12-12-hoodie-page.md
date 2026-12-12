# Hoodie Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the hoodie page's placeholder at `/fr/hoodie/<slug>` with the page of the design: photos per colour, line, price, texts, colour and size choice, "Ajouter au sac" (asking for a size), the folded sections, "Tu aimeras aussi", the phone's bar, and a real 404 for a hoodie not on sale.

**Architecture:** A public route `GET /api/store/hoodies/:slug` (in `apps/api/src/store/`) answers one hoodie on sale, through `onSale(now)`, with every photo and the stock per size of each colour, its texts, and up to 4 "Tu aimeras aussi" cards chosen by a pure function; anything else is a 404. The store draws the page on its server: a composable reads the route and tells "not on sale" from "the API is down", pure helpers pick the colour and keep the size, and a few components draw the parts.

**Tech Stack:** NestJS 12, Prisma 7, Zod 4, Nuxt 4.7 + `@nuxtjs/i18n`, Vue 3.5, Vitest, `@nuxt/test-utils`, supertest. No new dependency.

**Spec:** [docs/features/hoodie-page.md](../features/hoodie-page.md). Read it first: it fixes every text, rule and route below. Also [D-029](../decisions.md#d-029--the-hoodie-page-before-the-bag-in-the-colour-of-its-link), [shop.md](../features/shop.md) and [modules/web-shop.md](../modules/web-shop.md) (the card, `useShop`, the 2.5-second limit, the test patterns).

## Global Constraints

- **No code outside `release.ts` decides what is on sale:** the route filters with `onSale(now)`, `now` read once per request. A draft, a hoodie of a drop not out (even announced) and an unknown address get the same 404, with the same body.
- The route is public, `GET` only, `Cache-Control: no-store`; the slug is checked with Zod (1 to 120 characters, else 400).
- Never stock numbers in the answer, only whether a colour has a piece left in a size.
- "Tu aimeras aussi": at most **4**, only the audiences its own shop page shows (men: men + unisex; women: women + unisex; unisex: all), never the hoodie itself, its drop first (when it is the shown drop), then the most recently seen, with a piece left before sold out across the list; shorter rather than filled.
- The colour comes from `?colour=<key>`; otherwise the first colour with a piece left; otherwise the first. No size is chosen when the page opens.
- Texts exactly as in the spec's Texts table, French with "tu"; the hoodie's own texts stay French on `/en/`, marked `lang="fr"`.
- Never start the API with `apps/api/.env` as it is while testing: prefix `BREVO_API_KEY=`. Don't disturb the owner's running `pnpm dev`.
- Branch `feature/hoodie-page` (from `develop`); one commit per task.

## Review Focus

1. **A colour with no piece in the chosen size:** choosing it unchooses the size (never a chosen size that is crossed out), and "Ajouter au sac" asks again. Test in Task 4.
2. **The API down vs. not on sale:** a timeout shows "La boutique ne répond pas…" with "Réessayer", never "Ce hoodie n'est pas en vente."; a 404 or 400 shows the latter, with the status 404 on the server. Test in Tasks 4 and 5.
3. **A hoodie announced but not out, opened by its address:** the same 404 as an unknown address, and none of its texts in the page. Test in Tasks 2 and 5.
4. **A shared link in a colour** (`?colour=blanc`) drawn by the server in that colour, photos and sizes included; the language switch keeps it. Test in Task 5.
5. **Every colour sold out:** the button says "Épuisé", is disabled, and the sizes are all crossed out; one colour sold out: "Épuisé dans cette couleur". Test in Task 4.

---

## File structure

```
packages/schemas/src/store.ts         + StoreHoodieColour, StoreHoodieDetail, StoreHoodiePage, storeHoodieParamsSchema, HOODIE_PAGE_LIMITS
apps/api/src/store/                   order.ts (+ alsoLike), cards.ts (+ toHoodieDetail), store.service.ts (+ hoodie), store.controller.ts (+ GET hoodies/:slug)
apps/api/test/store-hoodie.e2e-spec.ts
apps/web/app/utils/hoodie.ts          chooseColour, sizeAfterColour, doorsOf, hoodieJsonLd (pure)
apps/web/app/composables/useHoodie.ts
apps/web/app/components/hoodie/       HoodieGallery, HoodieChoice, HoodieSections, HoodieBar, HoodieAlso
apps/web/app/pages/hoodie/[slug].vue  (replaces the placeholder)
apps/web/test/nuxt/hoodie-*.test.ts, test/e2e/hoodie.test.ts, test/fixtures/hoodie.ts
docs/modules/web-hoodie.md (+ api-store.md, schemas.md, README.md)
```

---

### Task 1: The hoodie page's shared types

**Files:** Modify `packages/schemas/src/store.ts`, `src/__tests__/store.spec.ts`.

**Interfaces — produces:**
- `HOODIE_PAGE_LIMITS = { alsoLike: 4 } as const`.
- `storeHoodieParamsSchema = z.object({ slug: z.string().trim().min(1).max(120) })`.
- `StoreHoodieColour` = `Omit<StoreShopColour, 'photo' | 'second'> & { photos: PhotoDto[] }`.
- `StoreHoodieDetail { slug; name; priceMillimes; line: string | null; lineSource: string; audience: Audience; summary: string; description: string; fit: string; care: string; colours: StoreHoodieColour[] }`.
- `StoreHoodiePage { now: string; hoodie: StoreHoodieDetail; alsoLike: StoreShopHoodie[] }`.

- [ ] **Step 1: Write the failing tests:** `storeHoodieParamsSchema` accepts `' sweat-noir '` (trimmed), refuses `''` and 121 characters; `HOODIE_PAGE_LIMITS` equals `{ alsoLike: 4 }`.
- [ ] **Step 2: Run** `pnpm --filter @tunivibe/schemas test` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS, then `pnpm --filter @tunivibe/schemas build`.
- [ ] **Step 5: Commit** "Add the hoodie page's shared types".

---

### Task 2: The hoodie's route

**Files:** Modify `apps/api/src/store/{order,cards,store.service,store.controller}.ts`, `order.spec.ts`. Create `apps/api/test/store-hoodie.e2e-spec.ts`.

**Interfaces:**
- Consumes: `onSaleNow` (the shared private read), `homeOrder`, `toShopHoodie`, `firstSeen`, `PhotosService.toDto`; Task 1.
- Produces:
  - `alsoLike<T extends WholeProduct>(ordered: T[], hoodie: T, shownDropId: string | null, now: Date): T[]` in `order.ts` (pure).
  - `toHoodieDetail(product: Sellable, toDto): StoreHoodieDetail` in `cards.ts`.
  - `StoreService.hoodie(now: Date, slug: string): Promise<StoreHoodiePage | null>`.
  - `GET /api/store/hoodies/:slug` → 200 `StoreHoodiePage`, or 404 (`NotFoundException`, the same body for every reason).

- [ ] **Step 1: Write the failing unit tests** in `order.spec.ts` for `alsoLike` (plain objects as the existing spec does):
  - `it('shows only what the hoodie's own shop page shows')`: for a men's hoodie, a women's hoodie of the same drop is left out; unisex ones are in; for a unisex hoodie, all are in.
  - `it('puts its drop first, then the most recently seen')` and `it('never shows the hoodie itself, and at most 4')`.
  - `it('puts sold-out hoodies last across the list')`: a sold-out hoodie of the drop comes after an in-stock one outside it.
  - `it('stays shorter rather than filling with the other audience')`: a women's hoodie with one other women's hoodie on sale and men's ones → one card.
- [ ] **Step 2: Write the failing e2e tests** with the helpers of `store-shop.e2e-spec.ts`:
  - `it('gives a hoodie on sale with its texts, colours and every photo')`: name, price, line, lineSource, summary, description, fit, care; colours in order with `key`, all photos in order (3 photos → 3 entries), sizes per colour (`{ m: 0 }` → `m` not in stock); `no-store`.
  - `it('answers the same 404 for a draft, a drop not out and an unknown address')`: the three bodies are equal; the announced drop's hoodie name appears nowhere.
  - `it('shows a sold-out hoodie of an ended drop')`.
  - `it('refuses an address too long to be a hoodie's')`: 121 characters → 400.
  - `it('suggests up to 4 hoodies its shop page would show')`: from the route, the rules above (one case is enough: they are tested in the unit tests).
- [ ] **Step 3: Run** the unit spec and `BREVO_API_KEY= npx vitest run --config ./vitest.config.e2e.ts test/store-hoodie.e2e-spec.ts` (in `apps/api`) → FAIL.
- [ ] **Step 4: Implement**, reusing `onSaleNow`; `alsoLike` is chosen from `homeOrder`'s list.
- [ ] **Step 5: Run** → PASS; then the whole API suite, e2e and lint.
- [ ] **Step 6: Commit** "Add the hoodie's route".

---

### Task 3: Choosing the colour and keeping the size

**Files:** Create `apps/web/app/utils/hoodie.ts`, `test/nuxt/hoodie-choice-rules.test.ts`, `test/fixtures/hoodie.ts`.

**Interfaces — produces:**

```ts
export function chooseColour(hoodie: StoreHoodieDetail, key: string | undefined): StoreHoodieColour   // the address's colour, else the first with a piece left, else the first
export function sizeAfterColour(colour: StoreHoodieColour, size: Size | null): Size | null           // kept when that colour has a piece in it
export function doorsOf(audience: Audience): ('homme' | 'femme')[]                                  // men: ['homme'], women: ['femme'], unisex: both
export function hoodieJsonLd(hoodie: StoreHoodieDetail, colour: StoreHoodieColour, url: string): Record<string, unknown>
```

`hoodieJsonLd`: schema.org `Product` with `name`, `image` (the colour's first photo, large), `description` (summary), `brand` `{ '@type': 'Brand', name: 'TUNIVIBE' }`, `offers` `{ '@type': 'Offer', price: '89.500', priceCurrency: 'TND', availability: 'https://schema.org/InStock' | '…/OutOfStock', url }` (in stock when the colour has a piece in any size).

- [ ] **Step 1: Write the failing tests:** `chooseColour` with `'blanc'` (has it), `'violet'` (doesn't), `undefined` with a first colour sold out (→ the second), every colour sold out (→ the first); `sizeAfterColour` keeps `m` when in stock in the new colour, `null` otherwise, `null` stays `null`; `doorsOf` for the three audiences; `hoodieJsonLd` price `'89.500'` for 89 500 millimes, `OutOfStock` for a sold-out colour.
- [ ] **Step 2: Run** `npx vitest run --project nuxt test/nuxt/hoodie-choice-rules.test.ts` → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS, lint, typecheck.
- [ ] **Step 5: Commit** "Add how the hoodie page chooses its colour and keeps the size".

---

### Task 4: The hoodie page

**Files:** Create `app/composables/useHoodie.ts`, `app/components/hoodie/{HoodieGallery,HoodieChoice,HoodieSections,HoodieBar,HoodieAlso}.vue`, `test/nuxt/hoodie-page.test.ts`. Modify `app/pages/hoodie/[slug].vue`, the locale files.

**Interfaces:**
- Consumes: Tasks 1 and 3; `useStoreApi`, `useHoodiePath`, `HoodieCard`, `cardOf`-style mapping for `alsoLike` (a `StoreShopHoodie` shown in its first colour with a piece left), `TvTape`, `TvButton`.
- Produces: `useHoodie(slug: string): Promise<{ page: Ref<StoreHoodiePage | null>; state: ComputedRef<'shown' | 'notFound' | 'down'>; pending: ComputedRef<boolean>; refresh(): Promise<void> }>` (awaited `useAsyncData('hoodie-' + slug)`; a 404 or 400 answer is `notFound`, a network error or the timeout is `down`; a failed request keeps the page's own answer, as `useShop` does).

What it does (spec, "How it works", "Texts"): the path (`doorsOf`), the gallery of the chosen colour (first photo across, then pairs; a colour without a photo shows the photo ground), the name, the line on `TvTape` and its source, the price, "En bref"; the colour buttons (a GET form, `name="colour"`, `aria-pressed`, "Couleur : Camel"), keeping the swatches in place on screen when the gallery's height changes; the sizes (`aria-pressed`, a crossed-out size disabled and read "XL, épuisé", "Une taille barrée est épuisée." when one is crossed out), "Guide des tailles" to `aide-guide-des-tailles`; "Ajouter au sac" ("Choisis ta taille." in an `aria-live` region and the focus to the first size left when no size; "Épuisé dans cette couleur" / "Épuisé" disabled); the lines under it; the `<details>` sections (the first open, empty ones left out, texts `lang="fr"` and keeping line breaks; "Livraison et retours" holds the home page's two placeholders and links to the help pages `aide-livraison` and `aide-retours`); "Tu aimeras aussi" (hidden when empty); the phone's bar (below 880px, once the page's button has scrolled above the screen, without sliding under reduced motion, "Camel, taille M", the price, the same action); "not on sale" (status 404 via `setResponseStatus` on the server, "Ce hoodie n'est pas en vente.", links to Homme and Femme); "down" ("La boutique ne répond pas pour l'instant. Réessaie dans un moment.", "Réessayer", busy while trying). Choosing a colour writes `?colour=<key>` with `router.replace`.

- [ ] **Step 1: Write the failing tests** (mock `useStoreApi` as the shop's tests do, with slow answers; fixtures from Task 3):
  - the path: men → "Accueil / Homme / <name>", women → Femme, unisex → "Homme · Femme";
  - `/fr/hoodie/x?colour=blanc` opens in white (photos and sizes); an unknown colour opens as without it;
  - choosing a colour swaps the gallery's photos and the sizes and writes `?colour=`; a chosen size the new colour has kept, otherwise unchosen (Review Focus 1);
  - a crossed-out size can't be chosen; "Une taille barrée est épuisée." only when one is crossed out;
  - "Ajouter au sac" without a size: "Choisis ta taille." and the focus on the first size left;
  - "Épuisé dans cette couleur" and "Épuisé" (Review Focus 5);
  - a section without text is left out; on `/en/` the texts are French with `lang="fr"`;
  - "Tu aimeras aussi" with its cards, hidden when empty;
  - not on sale (404 answer): "Ce hoodie n'est pas en vente." and the two links; down (a timeout): the "down" message and "Réessayer", never "pas en vente" (Review Focus 2);
  - the phone's bar: hidden at first, shown when the button's observer says it left above the screen (stub `IntersectionObserver`), its text "Camel, taille M";
  - English texts.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement**, with the design's `Product-v2` and `Product-phone` values through the existing tokens. **Step 4: Run** → PASS, then the whole store suite, lint, typecheck.
- [ ] **Step 5: Commit** "Add the hoodie page".

---

### Task 5: End to end, the page's description, and the docs

**Files:** Create `apps/web/test/e2e/hoodie.test.ts`, `docs/modules/web-hoodie.md`. Modify the page (`useSeoMeta`, the JSON-LD script, the canonical address), `docs/modules/api-store.md`, `schemas.md`, `web-shop.md`, `README.md` (modules), `docs/features/home.md` (the placeholder note), `docs/features/hoodie-page.md` (Shipped), `docs/roadmap.md` (Done).

- [ ] **Step 1: Write the failing end-to-end test** (a fake API as in `test/e2e/shop.test.ts`, answering `/api/store/hoodies/<slug>` and 404 for another slug):
  - `/fr/hoodie/sweat-noir?colour=blanc` drawn by the server in white (the white photo's address in the HTML, the white sizes);
  - `<title>Sweat Noir · TUNIVIBE</title>`, the description from "En bref", `og:image`, a `<script type="application/ld+json">` with `"priceCurrency":"TND"`, and the canonical address without the colour;
  - the header's EN link keeps `?colour=blanc` (Review Focus 4);
  - an unknown slug answers the status 404 with "Ce hoodie n'est pas en vente." and none of the fake API's other hoodies (Review Focus 3).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the description, the JSON-LD and the canonical. **Step 4: Run** `pnpm test && pnpm lint && pnpm build` → all pass.
- [ ] **Step 5: By hand:** a separate copy with its own database (`pnpm db:seed` on a throwaway database), at 1440, 1024, 820, 390 and 360: every colour and size, the colour from a shop card and back, a sold-out colour, the phone's bar, a hoodie not on sale, the swatches staying put when the photos change.
- [ ] **Step 6: Write the docs** (module page, the route, the Shipped part, the roadmap).
- [ ] **Step 7: Commit** "Describe the hoodie page, test it end to end, and document it".
