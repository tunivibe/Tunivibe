# API: Store

> **Location:** `apps/api/src/store/` · **Features:** [features/home.md](../features/home.md), [features/shop.md](../features/shop.md) · **Last updated:** 2026-12-12

## Responsible for

The store's public routes, under `/api/store`: the next announced drop (`next-drop`, for the band and the footer on every page) and everything the home page shows (`home`): the shown drop and its first four hoodies, the latest hoodies without a drop, the lines, the two sides' photos and the close-up's hoodie (`?near=<slug>`); and every hoodie on sale behind one of the shop's doors (`hoodies?for=men|women|drop`), each colour with its photos and its stock per size.

## Not responsible for

- Deciding what is on sale: [Drops](api-drops.md) (`onSale`, `statusesOf`, `firstSeen` in `release.ts`).
- Filtering, sorting and paging the shop: the [store](web-shop.md) does it.
- The hoodie page, the bag and the checkout: their own features.
- The answers' types and the queries' rules (`near`, `for`): [data rules](schemas.md) (`store.ts`).

## Depends on

[Drops](api-drops.md), [Hoodies](api-hoodies.md) (`wholeProduct`), [Photos](api-photos.md) (`toDto`, the photos' addresses).

## Watch out for

- **No sign-in, read only, never cached** (`Cache-Control: no-store`): a release must be seen at once. The moment is read once per request.
- **Every hoodie goes through `onSale(now)`.** Of the next drop, only `name`, `introFr`, `introEn` and `releaseAt` leave the API: never its hoodies, their names, photos or addresses. `near` answers `null` for a hoodie that isn't on sale, exactly as for one that doesn't exist.
- **The order of the home page** is in `order.ts`: the shown drop's hoodies in its order, then the others by `firstSeen` (not `firstLiveAt` alone: it may still be empty after a release). The lines, the latest hoodies and the two sides all come from that one order.
- **The shop's doors** (`shop` in `store.service.ts`): `men` takes men's and Mixte hoodies, `women` women's and Mixte ones, `drop` only the shown drop's (none without one). Each colour lists every size of the hoodie with whether that colour has a piece left: the store follows the chosen colour. `isNew`: in the shown drop, or without a drop and first seen less than 14 days ago (`SHOP_LIMITS.newDays`). `dropPosition` only behind `drop`.
- **Every hoodie on sale is read once per request** (`onSaleNow`, shared by the home page and the shop) and each answer is chosen from that list: fine for a catalogue of dozens of hoodies. If it grows to thousands, read only what each part needs, and filter the shop here.
- A hoodie on sale without an address or a price can't happen once saved online; such a row is left out rather than sent half empty.
