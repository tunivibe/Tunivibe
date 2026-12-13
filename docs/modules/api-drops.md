# API: Drops

> **Location:** `apps/api/src/drops/`, `src/common/saving.ts` · **Features:** [features/drops.md](../features/drops.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

- The one rule that says whether a drop is out and which hoodies are on sale at a given moment: `release.ts`.
- The drops in the dashboard (`/api/admin/drops`): the list, one drop, saving and deleting.

## Not responsible for

- The rules of a valid drop, and Tunisian time: [data rules](schemas.md).
- What customers see: the home page and the shop, when they are built. They must use `onSale` from `release.ts`.

## Depends on

[Database](api-database.md) (`Drop`, `Product`), [Hoodies](api-hoodies.md) (to show the hoodies of a drop), [Team sign-in](api-auth.md) (every route needs a team member).

## Watch out for

- **Anything that shows or sells a hoodie to a customer filters with `onSale(now)`,** never with the hoodie's own status: "En ligne" also means "ready, hidden until the release". The checkout checks it again when the order is placed.
- **The list's `piecesSold` and `piecesLeft`** (`piecesOf`): the pieces of the drop's hoodies in orders not cancelled or returned, and the stock left.
- **Nothing runs at the release.** Whether a drop is out follows from the clock and its hoodies. Only the moment it really came out is stored (`releasedAt`), by the next change that touches it: an empty `releasedAt` doesn't mean "not out". Use `stateOf`, `outSince` or `isOut`, never the column alone. The same goes for a hoodie's `firstLiveAt`: use `firstSeen`, and when the shop sorts by it, remember that it may still be empty after a release.
- **Every transaction that changes a drop or one of its hoodies** calls `noteReleaseBefore` before changing anything, and `noteReleaseAfter` (or `noteHoodieAfter`) after. Without them, a drop that loses its last hoodie online would be forgotten as if it had never come out.
- **Locks: the drop first, then its hoodies by id.** Nothing locks a hoodie and then a drop. `lockProduct` does it for a hoodie, `lockDrop` then `lockHoodies` for a drop.
- **The clock is read once per save, after the lock.** The release may happen while a save waits.
- **`isNotOut` is written out,** not `NOT isOut`: for a drop without a date, SQL finds "before now" neither true nor false, and the drop would be in neither list.
- **`runSave` (`common/saving.ts`) runs a save again** when it met another one (a name just taken, a deadlock). What is inside may therefore run several times: nothing in it may act outside the database, such as deleting files.
