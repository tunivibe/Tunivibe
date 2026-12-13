# API: Settings (Réglages)

> **Location:** `apps/api/src/settings/` · **Features:** [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

Réglages, under `/api/admin/settings`: reading (`GET`) and saving all of it at once (`PUT`): the shop's contact e-mail, phone and Instagram, the amount from which delivery is free, the return period, the delivery areas (each with its governorates, its days and its price) and the delivery companies (each with an optional tracking link). The store's view of it, `GET /api/store/delivery`: each governorate's area, days and price, and the free delivery amount. `storeDelivery()` and `contact()` for the [orders](api-orders.md).

## Not responsible for

- Working out an order's delivery: `deliveryCost` in the [data rules](schemas.md), used by the checkout and the store alike.
- Drawing Réglages: the [dashboard](dashboard-settings.md).

## Depends on

[Database](api-database.md) (the `StoreSettings`, `DeliveryArea` and `DeliveryCompany` tables, [database.md](../database.md)), [team sign-in](api-auth.md) (`TeamMemberGuard`).

## Watch out for

- **One row of settings,** `StoreSettings` with id 1, created by the orders' migration (and put back by the tests' reset) with "Toute la Tunisie": the 24 governorates, 2 to 4 working days, no price. **An area without a price delivers nothing:** the checkout refuses its governorates until the owner types one.
- **Saving replaces the areas** in the order sent (an area keeps its id when sent). A governorate belongs to one area at most, and an area's days run from 1 to 30 (`daysFrom` ≤ `daysTo`). A price of 0 is allowed (free delivery there); empty means no price yet.
- **A company left out is deleted, or hidden when an order carries it,** so past orders keep their company's name. A company sent with an unknown id is created anew. The order page offers only the visible ones.
- **A tracking link starts with `https://` and contains `{numero}`;** the shipped e-mail puts the tracking number there, encoded.
- **The return period** is 10 days at least (`ORDER_LIMITS.minReturnDays`), or empty.
- **The store's route is public and never cached;** it gives no contact details and no companies.
