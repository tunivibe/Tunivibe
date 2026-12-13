# Web store: frame and languages

> **Location:** `apps/web/app/layouts/`, `app/components/SiteHeader.vue`, `PhoneMenu.vue`, `SiteFooter.vue`, `app/composables/useStoreLinks.ts`, `DropBand.vue`, `FooterNextDrop.vue`, `useNextDrop.ts`, `useCountdown.ts`, `useServerClock.ts`, `useHeaderAway.ts`, `i18n/`, `server/middleware/locale-redirect.ts`, `nuxt.config.ts` · **Features:** [features/groundwork.md](../features/groundwork.md), [features/home.md](../features/home.md) · **Last updated:** 2026-12-13

## Responsible for

The frame every store page sits in (header, phone menu, footer) and the store's two languages: every page at `/fr/...` and `/en/...` with its own words per language, `/` and any address without a language sent to French ([D-016](../decisions.md#d-016--store-addresses-per-language-fr-and-en)).

## Not responsible for

The content of the pages: each feature replaces its placeholder page (`PlaceholderPage`).

## Depends on

`@tunivibe/ui`, `@nuxtjs/i18n`. On the server, `NUXT_PUBLIC_I18N_BASE_URL` sets the address used in the links to each page's other-language version.

## Watch out for

- A new page needs its French and English addresses in the `i18n.pages` map of `nuxt.config.ts`, keyed by the page's route name (`aide-livraison` for `pages/aide/livraison.vue`).
- The store's texts live in `i18n/locales/fr.json` and `en.json`. A literal `@` in a text is written `{'@'}`.
- The menu and footer links are listed once, in `useStoreLinks()`.
- `locale-redirect.ts` sends any address without `/fr/` or `/en/` to French, and `/FR/...` or `/EN/...` to the lowercase address; it skips Nuxt's own files, `/_i18n`, `/api/...` and files with an extension. A new internal path that must not be redirected goes in its list.
- The tab icon is `public/favicon.svg`; the dashboard has a copy of the same file.
- The search and account icons of the design come with their features (Phases 4 and 2), not before.
- **The band** (`DropBand.vue`) sits above the header on every page while a drop is announced, and the footer's first column then shows that drop (`FooterNextDrop.vue`). Both read one request (`useNextDrop`, `GET /api/store/next-drop`); without an answer there is simply no band. The time left counts from the API's clock (`useServerClock`), learned in the browser, never on the server. At zero the band says the drop is out, and `useState('drop-zero')` turns true for the home page. On a phone (720px and less) the band is one row, 56px high: the drop and its day on the left, the countdown on the right with its numbers large and its units small (`timeLeftParts`).
- **The phone menu opens where the header ends**, measured when it opens (the band may push the header down), and the band is `inert` while it is open. It unrolls from under the header as a curtain (a `clip-path` transition, 260ms open, 180ms closed); it rests at `clip-path: inset(0)`, since a browser can't animate from `none`. Its links are 20px.
- **The header steps aside** on the way down past 80px (`useHeaderAway`), comes back on the way up or when something in it has the focus, and never while the phone menu is open. On the home page it is clear over the first screen (`is-over`): it knows the home page from the address, so the server and the browser draw the same header.
- The header switches to its phone layout below 1080px: the French links need the room. Check a new menu link at that width in French.
- Whether the phone menu is open is shared through `usePhoneMenuOpen()`, so the layout can make the page behind it `inert`.
