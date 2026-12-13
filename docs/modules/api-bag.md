# API: Bag

> **Location:** `apps/api/src/bag/` · **Features:** [features/bag.md](../features/bag.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

The customer's bag, under `/api/store/bag`: reading it (`GET`), adding one piece (`POST lines`, which creates the bag), setting a line's quantity (`PUT lines/:id`, 0 removes it) and holding it again (`POST hold`). Holding pieces for 15 minutes (30 at most from the first hold) so two customers can't take the same last piece, and telling the store's other routes how many pieces of each size are held (`heldPieces` in `holds.ts`).

## Not responsible for

- Deciding what is on sale: [Drops](api-drops.md) (`onSale(now)`). Only hoodies on sale can be added; a hoodie taken off sale shows as `gone`.
- Showing held pieces as sold out on the home page, the shop and the hoodie page: the [store's routes](api-store.md) subtract them.
- The team's stock numbers: holds never change them; placing an order does, and empties the bag's lines ([Orders](api-orders.md)). The checkout locks the bag and its sizes as holding does: `lockVariants`, `viewOf` and the `Tx` type are exported for it.
- Drawing the bag: the [store](web-bag.md).
- The bag's types, limits and request rules: [data rules](schemas.md) (`bag.ts`, `BAG_LIMITS`).

## Depends on

[Database](api-database.md) (the `Bag` and `BagLine` tables, [database.md](../database.md)), [Drops](api-drops.md) (`onSale`), [Photos](api-photos.md) (the lines' photos), `@nestjs/throttler` (its module is set up in [team sign-in](api-auth.md)).

## Watch out for

- **The secret is the bag's only key.** The browser draws it (32 random bytes, base64url) and sends it in `X-Bag`; the API keeps only its SHA-256 (`tokenHash`). A malformed `X-Bag` is a 400 (`@BagSecret()` checks it: NestJS runs no pipes on `@Headers()`); an unknown one is a 404, except on `POST lines`, which creates the bag under it. Bags unchanged for 30 days are deleted when a bag is created: no job to run.
- **A hold ends by the clock, with nothing run:** pieces held are the lines whose `heldUntil` is later than now (`isHeld`, `heldPieces`). Every held line of a bag shares one moment; the bag's `heldUntil` is the earliest. `heldUntilAfterHold(now, firstHeldAt)` gives now + 15 minutes, capped at `firstHeldAt` + 30, and `null` once past: the line can't be held again (`holdable: false`).
- **Holding runs in one transaction that locks the sizes' `Variant` rows** (`SELECT … FOR UPDATE`, in id order, so two bags locking the same sizes wait in turn and never block each other forever), then counts the pieces held in the other bags. That is what makes the last piece go to one bag only: keep any new way of holding inside it.
- **What extends a hold:** adding and raising a quantity. `POST hold` (sent when the bag is opened and on "Commander") holds again only a bag none of whose lines is still held. Lowering a quantity and reading the bag never do: opening a held bag again and again can't keep pieces forever.
- **Refusals are 409 with `{ reason, own? }`:** `taken` (`own: true` when this bag already holds the size's last pieces), `sizeLimit` (3), `bagLimit` (10), `notOnSale`. A hoodie not on sale and an unknown one get the same answer.
- **`gone` lines carry only `id` and `quantity`:** never the hoodie's name, photo, price or address, so a hoodie taken off sale can't be seen through a bag. Prices are always today's.
- **One limit per connection for every route that holds** (`BagThrottlerGuard`: 60 in 10 minutes, one counter shared by `POST lines`, `PUT lines/:id` and `POST hold`); reading isn't limited. Behind the live site's proxy it counts the visitor's own address only once the API trusts one proxy hop (see [architecture](../architecture.md#hosting)).
- **Never cached** (`Cache-Control: no-store`), and `now` is read once per request, as in the store's other routes.
