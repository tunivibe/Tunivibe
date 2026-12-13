# Shared: data rules (`@tunivibe/schemas`)

> **Location:** `packages/schemas/` · **Features:** [features/team-sign-in.md](../features/team-sign-in.md), [features/hoodies.md](../features/hoodies.md), [features/drops.md](../features/drops.md), [features/home.md](../features/home.md), [features/shop.md](../features/shop.md), [features/hoodie-page.md](../features/hoodie-page.md), [features/bag.md](../features/bag.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

The rules for valid data, written once with Zod ([D-023](../decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)) and used by the API (to refuse bad requests) and by the dashboard's forms (to explain the mistake before sending). The messages are in French, as the dashboard shows them.

- **Sign-in** (`src/auth.ts`): `emailSchema` (trimmed, lower case, valid, at most 254 characters), `passwordSchema` (12 to 256 characters), and the request bodies `signInSchema`, `passwordLinkRequestSchema` and `setPasswordSchema`, with their types.
- **Hoodies** (`src/product.ts`, `src/colour.ts`): sizes, limits, reading and writing prices (`parsePrice`, `formatPrice`) and stock numbers, what an online hoodie needs (`productContentSchema`), the body of a save, and the shape of the API's answers.
- **The store** (`src/store.ts`): what the store's public routes answer (`StoreHome`, `StoreNextDrop`, `StoreHoodie`, `StoreLine`, `StoreAnnouncement`), `HOME_LIMITS` (four hoodies, three lines) and the home page's `near` query; the shop's answer (`StoreShop`, `StoreShopHoodie`, `StoreShopColour`: each colour with its photos and stock per size), its doors (`SHOP_DOORS`, `storeShopQuerySchema`) and `SHOP_LIMITS` (12 hoodies at a time, new for 14 days); the hoodie page's answer (`StoreHoodiePage`, `StoreHoodieDetail`, `StoreHoodieColour` with every photo), its address rule (`storeHoodieParamsSchema`) and `HOODIE_PAGE_LIMITS` (4 in "Tu aimeras aussi"). `formatPrice` writes English prices too: "89.500 TND".
- **The bag** (`src/bag.ts`): `BAG_LIMITS` (held 15 minutes, 30 at most from the first hold, 3 per size, 10 in the bag, kept 30 days, 60 holding requests per 10 minutes), the secret's rule (`bagSecretSchema`: 43 base64url characters), the request bodies (`addBagLineSchema`, `setBagQuantitySchema`), the bag's answer (`StoreBag`, its lines `StoreBagLineShown` and `StoreBagLineGone`, `BagLineState`) and the refusals (`StoreBagRefusal`, `BagRefusal`).
- **Orders** (`src/order.ts`): the 24 governorates (`GOVERNORATES`, `governorateName`), phone numbers (`normalizePhone`, `formatPhone`, `phoneSchema`: 8 digits not starting with 0 or 1, an optional +216 or 00216), order numbers (`orderLabel`, `parseOrderLabel`: TV-1001), `ORDER_LIMITS`, the statuses and what each allows (`ORDER_STATUSES`, `IN_PROGRESS`, `actionsOf`), the e-mails and those that still fit a status (`ORDER_EMAILS`, `emailsOf`); the checkout's body and its fields' problems (`checkoutSchema`, `checkoutProblems`), the delivery as the store reads it and its sum (`StoreDelivery`, `deliveryCost`, free from an amount), the placed order and the refusals (`StoreOrderPlaced`, `StoreOrderRefusal`); the team's list, order, slips and request bodies (`orderListQuerySchema`, `OrderList`, `OrderDetail`, `OrderSlip`, `orderMoveSchema`, `shipSchema`, `noteSchema`, `correctOrderSchema`).
- **Réglages** (`src/settings.ts`): `settingsSchema` (contact details, free delivery, return period, areas with one place per governorate, companies with a tracking link containing `{numero}`) and `SettingsDto`.
- **Drops** (`src/drop.ts`): the limits, the body of a save and the API's answers, and **Tunisian time**: `tunisMoment` (a day and an hour in Tunisia, as a moment) and `tunisParts` (the way back). Tunisia is always one hour ahead of UTC.

## Not responsible for

Rules that need the database (is this e-mail already used?): those stay in the API.

## Depends on

Zod 4.

## Watch out for

- **The package is compiled** to `dist/` (by `tsc`, on `pnpm install` and `pnpm build`), because the API runs as plain Node and can't load TypeScript from another package. `pnpm dev` builds it first. After changing a rule without `dev` running, run `pnpm --filter @tunivibe/schemas build`.
- **Sign-in accepts any password of 1 to 256 characters.** The 12-character rule applies only when choosing a password, so the sign-in form doesn't hint at it.
- In the API, use `ZodValidationPipe` (`apps/api/src/common/`) with a schema. It answers 400 with Zod's messages.
