# Shared: the look (`@tunivibe/ui`)

> **Location:** `packages/ui/` · **Features:** [features/groundwork.md](../features/groundwork.md), [features/home.md](../features/home.md), [features/shop.md](../features/shop.md) · **Last updated:** 2026-12-13

## Responsible for

The TUNIVIBE look shared by the store and the dashboard: the colours and sizes as CSS variables (`tokens.css`, plus the dashboard's overrides in `dashboard.css`), the fonts (`fonts.css`), the icons, the shared building blocks `TvLogo`, `TvIcon`, `TvButton`, `TvTape` (the label with a hoodie's line) and `TvProductCard` (a hoodie's card, in the dashboard's preview; the store has its own, `HoodieCard`), and `focusMainContent()`, which moves the focus to the page content after a menu closes.

## Not responsible for

Page layouts, headers, menus and texts: each app owns its own. Translations live in the store.

## Depends on

Vue (peer dependency) and the Fontsource packages, which serve the fonts from our own server ([D-021](../decisions.md#d-021--how-the-look-and-the-languages-are-built)).

## Watch out for

- The apps use the package as source: Nuxt lists it under `build.transpile`, Vite compiles it directly. There is no build step.
- CSS variables are named by role (`--tv-page`, `--tv-text`, `--tv-action`...), not by colour, so the dark version (Phase 4) only redefines their values. Use the variables, never the hex codes, in the apps. The e-mails and the two `favicon.svg` files can't use variables: change them by hand when the palette changes ([D-032](../decisions.md#d-032--the-palette-is-mediterranean-crimson-on-bone)).
- `--tv-night` (`#1E1614`) and `--tv-black` (`#0D0A09`) are the deepest browns, behind photos and the film on the home page.
- Errors, warnings, successes and information have their own variables (`--tv-error`, `--tv-warning`, `--tv-success`, `--tv-info`): never use `--tv-accent` for them. A test checks that every text colour is readable on the page.
- The icons are copied from the design ([the icon shapes](../features/groundwork.md#the-icon-shapes)); add a new one in `src/icons.ts`, drawn on the same 24px grid. `filter` (three narrowing lines) is the shop's "Filtrer et trier"; `cash` (a banknote) is the hoodie page's "Paiement à la livraison".
- `TvLogo` sets its font size inline (never under 22px). To change it with a media query, the app's CSS needs `!important`.
- `TvButton` renders the component passed in `as` (for example `NuxtLink` or `RouterLink`) with the other attributes, a link when given `href`, otherwise a button.
