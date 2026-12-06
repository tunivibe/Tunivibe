# API: Hoodies

> **Location:** `apps/api/src/products/`, `src/colours/`, `src/common/text.ts` · **Features:** [features/hoodies.md](../features/hoodies.md) · **Last updated:** 2026-12-07

## Responsible for

- The hoodies in the dashboard (`/api/admin/products`): the list with its search, filters and pages, one hoodie, saving and deleting.
- The colours shared by all hoodies (`/api/admin/colours`).
- The address of a hoodie on the store (`slug`), given the first time it goes online and never changed.

## Not responsible for

- The rules of a valid hoodie: [data rules](schemas.md).
- The photo files: [Photos](api-photos.md).
- What customers see, and lowering the stock when they order: the shop and the checkout, when they are built.

## Depends on

[Database](api-database.md) (`Product`, `Colour`, `ProductColour`, `Variant`), [Photos](api-photos.md), [Team sign-in](api-auth.md) (every route needs a team member).

## Watch out for

- **`save-product.ts` is the delicate part.** It saves the whole page in one transaction. Read "Saving, precisely" in [the design](../features/hoodies.md#saving-precisely) before changing it: the version, `was` and `now`, the save received twice, and why each stock number is written only if it hasn't moved.
- **Anything that changes or deletes a whole hoodie calls `lockProduct` first,** so that it waits for a colleague's save instead of failing.
- **The checkout must lower the stock with a condition** (`updateMany … where stock >= quantity`, then check the count) and must not touch `Product.version`. The database refuses a stock below 0.
- **The stock is what is left to sell,** not what is on the shelf ([D-025](../decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock)).
- **"Sold out" isn't stored.** It is an online hoodie without any piece left; `statusFilters` in `products.service.ts` says so once.
- **Search** compares `searchText`, the name and line without capitals or accents. Anything that changes the name or the line must update it.
- **When orders exist,** a hoodie that somebody ordered must not be deleted, only switched to a draft. Order lines keep their own copy of the name, colour, size and price.
