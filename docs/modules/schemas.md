# Shared: data rules (`@tunivibe/schemas`)

> **Location:** `packages/schemas/` · **Features:** [features/team-sign-in.md](../features/team-sign-in.md), [features/hoodies.md](../features/hoodies.md), [features/drops.md](../features/drops.md), [features/home.md](../features/home.md) · **Last updated:** 2026-12-11

## Responsible for

The rules for valid data, written once with Zod ([D-023](../decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)) and used by the API (to refuse bad requests) and by the dashboard's forms (to explain the mistake before sending). The messages are in French, as the dashboard shows them.

- **Sign-in** (`src/auth.ts`): `emailSchema` (trimmed, lower case, valid, at most 254 characters), `passwordSchema` (12 to 256 characters), and the request bodies `signInSchema`, `passwordLinkRequestSchema` and `setPasswordSchema`, with their types.
- **Hoodies** (`src/product.ts`, `src/colour.ts`): sizes, limits, reading and writing prices (`parsePrice`, `formatPrice`) and stock numbers, what an online hoodie needs (`productContentSchema`), the body of a save, and the shape of the API's answers.
- **The store** (`src/store.ts`): what the store's public routes answer (`StoreHome`, `StoreNextDrop`, `StoreHoodie`, `StoreLine`, `StoreAnnouncement`), `HOME_LIMITS` (four hoodies, three lines) and the home page's `near` query. `formatPrice` writes English prices too: "89.500 TND".
- **Drops** (`src/drop.ts`): the limits, the body of a save and the API's answers, and **Tunisian time**: `tunisMoment` (a day and an hour in Tunisia, as a moment) and `tunisParts` (the way back). Tunisia is always one hour ahead of UTC.

## Not responsible for

Rules that need the database (is this e-mail already used?): those stay in the API.

## Depends on

Zod 4.

## Watch out for

- **The package is compiled** to `dist/` (by `tsc`, on `pnpm install` and `pnpm build`), because the API runs as plain Node and can't load TypeScript from another package. `pnpm dev` builds it first. After changing a rule without `dev` running, run `pnpm --filter @tunivibe/schemas build`.
- **Sign-in accepts any password of 1 to 256 characters.** The 12-character rule applies only when choosing a password, so the sign-in form doesn't hint at it.
- In the API, use `ZodValidationPipe` (`apps/api/src/common/`) with a schema. It answers 400 with Zod's messages.
