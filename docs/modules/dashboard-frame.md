# Dashboard: frame

> **Location:** `apps/dashboard/src/layout/`, `src/router/index.ts`, `src/views/EmptySection.vue` · **Features:** [features/groundwork.md](../features/groundwork.md) · **Last updated:** 2026-12-13

## Responsible for

The frame of the dashboard, in French ([D-020](../decisions.md#d-020--the-dashboard-is-in-french-only)): the side menu on a computer, the top bar, bottom bar and "Plus" panel on a phone (below 900px wide), the sections and their addresses.

## Not responsible for

The content of each section: [Commandes](dashboard-orders.md), [Hoodies](dashboard-hoodies.md), [Drops](dashboard-drops.md) and [Réglages](dashboard-settings.md). Signing in, the guard and the sign-in pages: [Sign-in](dashboard-sign-in.md).

## Depends on

`@tunivibe/ui`, Vue Router. `VITE_STORE_URL` is the store address opened by "Voir la boutique"; the build stops without it (`requireStoreUrl.ts`).

## Watch out for

- The sections are listed once, in `src/layout/sections.ts`: add a section there (name, French label, address, icon) and the menu, the "Plus" panel and the router follow.
- A page inside a section says which one with `meta.section`, so the menus keep it marked (for example on `/hoodies/<id>`).
- `/` and any unknown address go to `/commandes`.
- `App.vue` shows the sign-in pages (`meta.public`) in `AuthLayout`, and every other page in `AdminLayout`. The side menu and the "Plus" panel show who is signed in (their initials, `initials.ts`, and name), and "Se déconnecter" as a row of the menu with the `sign-out` icon.
- `AdminLayout` shares whether the "Plus" panel is open with `PhoneBars` (`plusPanel.ts`), and makes the content `inert` while it is.
- The dashboard is a single-page app with real addresses: on the server, every address must return `index.html` ([D-018](../decisions.md#d-018--how-the-platform-runs-on-the-server)).
