# Groundwork: the look and the languages

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-06

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The frame that every later screen of the store and the dashboard sits in: the light look of [the design](../brand.md#the-design) (colours, fonts, icons, logo, buttons), the store in French and English, and the empty layout of each app.

### Why

Every Phase 1 feature (hoodies, shop, bag, checkout, orders) needs the same look and the same languages. Building them once, first, means each feature only adds its own screens, and the store and the dashboard can't drift apart.

### Who uses it

- **Customers** see the store's frame: header, footer, language switch.
- **Team members** see the dashboard's frame: the menu and the content area.

### User stories

- As a *customer*, I want the store in French or English, so that I can read it in the language I prefer.
- As a *customer*, I want to switch language on any page and stay on that page.
- As a *team member*, I want a dashboard in French, laid out like the design, so that every tool is where I expect it.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - One shared package, `@tunivibe/ui`, holding the look: colours and sizes as CSS variables, the fonts, the icons, and three building blocks (logo, icon, button). Both apps use it.
  - The light version only, set up so the dark version (Phase 4) can be added later without changing any screen ([D-017](../decisions.md#d-017--the-light-version-is-the-default-look)).
  - The store in French and English at `/fr/` and `/en/`, opening in French ([D-016](../decisions.md#d-016--store-addresses-per-language-fr-and-en)).
  - The store's frame: header, phone menu, footer, an empty home page, and placeholder pages for the menu links.
  - The dashboard's frame, in French only ([D-020](../decisions.md#d-020--the-dashboard-is-in-french-only)): the side menu on a computer, the top and bottom bars on a phone, and an empty page per Phase 1 section.
- **Not in this feature:**
  - Any real page content: home page sections, shop, hoodie page, bag, checkout, help pages. Each comes with its own feature.
  - Team sign-in, and the dashboard's user block and sign-out. They come with the team sign-in feature, designed next.
  - The dark version, search, customer accounts, the newsletter (later phases).
  - Motion beyond the small hover and press transitions of the button, and the store's phone menu fading in over 200ms (both from the design).

### How it works

**Store, on a computer**

```
┌──────────────────────────────────────────────────────────────────┐
│ Nouveau drop  Homme  Femme  Notre histoire    TUNIVIBE  FR/EN [bag]│  header
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│                      (page content)                              │
│                                                                  │
├──────────────────────────────────────────────────────────────────┤
│ [About line]          Boutique      Aide             Contact     │  footer
│                       Nouveau drop  Livraison        Instagram   │
│                       Homme         Retours          [e-mail]    │
│                       Femme         Guide des tailles [téléphone]│
│ © [YEAR] TUNIVIBE · Conditions de vente · Confidentialité        │
│ T U N I V I B E   (the logo across the full width)               │
└──────────────────────────────────────────────────────────────────┘
```

- **Header:** sticky at the top of the page, 72px high plus a 1px divider line underneath, on the page colour (bone). The logo is centred, set at 32px (28px below 560px wide). It links to the home page in the current language.
- **Header, computer:** the menu links on the left (Archivo 600, 16px, 32px apart; a grey underline on hover, a red underline on the current page); the language switch and the bag on the right.
- **Below 1080px wide** the header switches to its phone layout (the design's 940px leaves the French links no room): the menu button on the left, the bag on the right; the links and the language switch move into the menu. Below 560px it is 60px high.
- **Phone menu:** it opens full screen under the header. The links are Archivo 600, 24px, each on a 64px row with a divider line; at the bottom, a "Langue" label and two 48px buttons, "Français" and "English" (the current one filled).
- **The search and account icons** of the design are left out until their features (search in Phase 4, accounts in Phase 2), so the store never shows a button that does nothing. *(My call.)*
- **The bag icon** links to the bag. Until the bag feature exists, it opens a placeholder page.
- **The language switch** shows `FR` and `EN` (14px; the other language in the muted colour). Choosing one opens the same page in the other language.
- **Menu links** (Nouveau drop, Homme, Femme, Notre histoire) and the footer's help and legal links open placeholder pages with only the page title, until each feature replaces them.
- **Footer:** on the page colour (bone), with a divider line above it. Columns of links (headings 14px 600 in the muted colour; links with a red underline on hover), then a line with the copyright and the legal links (14px), then the logo across the full width. The texts that are still unknown (about line, contact details, year) are visible `[placeholders]`. The "Contact" column shows the Instagram account, the e-mail and the phone; the contact form comes in Phase 2.
- **Spacing:** content up to 1280px wide, with 32px on each side (20px below 720px, 16px below 560px).
- **Addresses:** `tuni-vibe.com/` redirects to `/fr/`. Every page exists at `/fr/...` and `/en/...`, with its own words in each language ([D-016](../decisions.md#d-016--store-addresses-per-language-fr-and-en)); hoodie pages will use the hoodie's French name in both. The page's `lang` attribute follows the language, and each page tells search engines where its other-language version is.
- **The placeholder pages and their addresses** *(my call; each feature may rename its own)*:

  | Page | French | English |
  |------|--------|---------|
  | Home | `/fr/` | `/en/` |
  | New drop | `/fr/nouveau-drop` | `/en/new-drop` |
  | Men | `/fr/homme` | `/en/men` |
  | Women | `/fr/femme` | `/en/women` |
  | Our story | `/fr/notre-histoire` | `/en/our-story` |
  | Delivery | `/fr/aide/livraison` | `/en/help/delivery` |
  | Returns | `/fr/aide/retours` | `/en/help/returns` |
  | Size guide | `/fr/aide/guide-des-tailles` | `/en/help/size-guide` |
  | Terms of sale | `/fr/conditions-de-vente` | `/en/terms-of-sale` |
  | Privacy | `/fr/confidentialite` | `/en/privacy` |
  | Bag | `/fr/sac` | `/en/bag` |
- **Browser tab icon:** a red "T" on black, the design's stand-in, drawn as a shape (`favicon.svg`) so it doesn't depend on the logo font.

**Dashboard, on a computer**

```
┌───────────────┬──────────────────────────────────────────────┐
│ TUNIVIBE      │  Commandes                                    │
│               │                                               │
│ Commandes     │  (page content, up to 1112px wide)            │
│ Hoodies       │                                               │
│ Drops         │                                               │
│ Réglages      │                                               │
│               │                                               │
│ Voir la       │                                               │
│ boutique ↗    │                                               │
└───────────────┴──────────────────────────────────────────────┘
```

- A 248px side menu, with a divider line on its right, that stays in place while the page scrolls. At the top, the logo (28px). Each entry has its 20px icon and its name (Archivo 600, 44px high); hover shows a light grey background, the current section is black with bone text. The Phase 1 sections: **Commandes**, **Hoodies**, **Drops**, **Réglages**, then **Voir la boutique**, which opens the store in a new tab. The other sections of the design (Vue d'ensemble, Pages, Clients, Avis, Codes promo, Messages) are added with their phases. *(My call on the French labels.)*
- Each section opens an empty page with its title (Archivo 600, 28px). The content area has 28px of space above and 40px on each side, and is at most 1112px wide.
- `admin.tuni-vibe.com/` opens **Commandes**, the team's daily work.
- **On a phone:** a top bar with the logo, and a bottom bar with **Commandes**, **Hoodies** and **Plus**. **Plus** opens the full list of sections and **Voir la boutique**, as in the design's phone menu.
- The dashboard is quieter than the store, as in the design: Sedgwick Ave Display appears only in the logo, text is 15px, and red is kept for what needs action.

### The shared package `@tunivibe/ui`

A new workspace package in `packages/ui`, used by both apps as source (the apps compile it).

- **Colours and sizes** (`tokens.css`): CSS variables named by role, not by colour, so the dark version only redefines their values:

  | Variable | Light value | Used for |
  |----------|-------------|----------|
  | `--tv-page` | Bone `#EDE6DA` | Page background |
  | `--tv-text` | Black `#0B0B0B` | Text |
  | `--tv-text-muted` | `#3A3A3A` | Secondary text |
  | `--tv-border` | `#3A3A3A` | Input borders |
  | `--tv-divider` | Grey `#A8A29A` | Dividers |
  | `--tv-photo` | Sand `#D6CFC2` | Behind product photos |
  | `--tv-action` / `--tv-on-action` | Deep red `#B3221A` / bone | Buttons and tags |
  | `--tv-accent` | Red `#C9281E` | The red home section, error borders |
  | `--tv-focus` | Black | Focus outline (bone on dark sections) |

  Plus the fonts; the type sizes of the design:

  | Use | Font and size |
  |-----|---------------|
  | Home page headline | Sedgwick Ave Display, `clamp(44px, 6.6vw, 108px)` |
  | Home page statement | Sedgwick Ave Display, `clamp(40px, 7.4vw, 112px)` |
  | Main title of a page | Sedgwick Ave Display, `clamp(32px, 3.6vw, 48px)` |
  | Home page section titles | Archivo 600, `clamp(26px, 2.6vw, 36px)` |
  | Page section titles | Archivo 600, `clamp(22px, 2.2vw, 30px)` |
  | Panel and form section titles | Archivo 600, 20 to 22px |
  | Hoodie lines, sentence under a title | Sedgwick Ave, at least 18px |
  | Text | Archivo 400: 16px; lead 18px; small 14px; never under 12px |
  | Buttons and menus | Archivo 600, 16px |

  Display titles have a line height of at least 1.05. Also: the content width (1280px) and side padding, the section spacing (96px), and the motion timings (press 120ms, hover 160ms, enter 240ms, easing `cubic-bezier(0.23, 1, 0.32, 1)`, all off when the visitor asks for reduced motion).
  The dashboard overrides a few values (text 15px, page titles Archivo 600 at 28px, buttons 44px high).
- **Fonts:** Sedgwick Ave Display, Sedgwick Ave and Archivo (weights 400 and 600, normal width), served from our own server, not from Google. The package imports them, so both apps get them.
- **`TvLogo`:** the word `TUNIVIBE` typed in capitals in Sedgwick Ave Display, never capitalised by styling, line height 1.1. One colour, set by the parent. A `size` prop that sets the font size, as in the design (32px in the store's header, 28px on phones and in the dashboard); it never goes under 22px, which keeps the letters at least about 17px high.
- **`TvIcon`:** the icons of the design's set A, drawn on a 24px grid with 1.5px lines, square ends and sharp corners (see [the icon shapes](#the-icon-shapes) below). Shown at 24px in the store's header and 20px in the dashboard's menu. Hidden from screen readers; the button or link around it carries the label. The dashboard menu's own icons (orders, hoodies, drops, settings) are copied from the design's dashboard screens into the same set.
- **`TvButton`:** 2px corners, Archivo 600, a slight shrink when pressed. **Primary:** deep red with bone text; on hover it turns to the text colour (black, with bone text, in the light version). **Secondary:** no fill, a border in the text colour; on hover it fills with the text colour. Sizes: 56px high in the store, 44px and 36px in the dashboard. Renders a link when given an address, a button otherwise.

### Where the values come from

[The design](../brand.md#the-design) is a claude.ai artifact that the builder can read with the artifact tools. Its files `project/DESIGN.md` (the rules), `project/Icons-3afsa.dc.html` (the icons), `project/Home-v4-light.dc.html` (the store's header, phone menu, footer, buttons, links and breakpoints), `project/Admin-orders-light.dc.html` and `project/Admin-menu-phone-light.dc.html` (the dashboard's frame) hold every value. This document repeats the ones that matter; for anything else, copy the design. The design keeps one set of colour variables and swaps their values for the light version, exactly as `tokens.css` does.

### The icon shapes

Set A, from the design, each in a 24×24 box with `fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter`:

| Icon | Shape |
|------|-------|
| menu | `<path d="M3 8.25 H21"/><path d="M3 15.75 H21"/>` |
| search | `<circle cx="10.5" cy="10.5" r="6.75"/><path d="M15.4 15.4 L21 21"/>` |
| account | `<circle cx="12" cy="8" r="3.75"/><path d="M4.75 21 C4.75 17.2 7.9 14.75 12 14.75 C16.1 14.75 19.25 17.2 19.25 21"/>` |
| bag | `<path d="M4.75 8.25 H19.25 V20.25 H4.75 Z"/><path d="M8.75 8.25 V7 C8.75 5.1 10.2 3.75 12 3.75 C13.8 3.75 15.25 5.1 15.25 7 V8.25"/>` |
| close | `<path d="M5 5 L19 19"/><path d="M19 5 L5 19"/>` |
| pay on delivery | `<path d="M2.75 6.25 H21.25 V17.75 H2.75 Z"/><circle cx="12" cy="12" r="2.75"/>` |
| delivery | `<path d="M2.75 6.25 H14.25 V16.75 H2.75 Z"/><path d="M14.25 9.75 H18.5 L21.25 13 V16.75 H14.25"/><circle cx="7" cy="17.5" r="1.75"/><circle cx="17.5" cy="17.5" r="1.75"/>` |
| returns | `<path d="M9 5 L4.25 9.75 L9 14.5"/><path d="M4.75 9.75 H15 C17.9 9.75 19.75 12 19.75 14.75 C19.75 17.5 17.9 19.75 15 19.75 H11"/>` |
| Instagram | `<rect x="3.75" y="3.75" width="16.5" height="16.5" rx="4.5"/><circle cx="12" cy="12" r="3.75"/><path d="M16.9 6.9 H17.4"/>` |

### Data

None.

### API

None.

### Web store

- Add `@nuxtjs/i18n`: languages `fr` (default) and `en`, every address prefixed, each page with its own address in each language, `/` redirects to `/fr/`, no detection of the browser's language. Texts in `apps/web/i18n/locales/fr.json` and `en.json`.
- A default layout with the header, the phone menu and the footer.
- Pages: the home page (empty, inside the frame), and placeholder pages for the menu, help and legal links, and the bag.
- Remove the current placeholder home page that shows the API status.

### Dashboard

- A layout with the side menu (computer) and the top and bottom bars (phone).
- Routes and empty pages: `/commandes` (also `/`), `/hoodies`, `/drops`, `/reglages`.
- Texts in French, written directly in the components.
- Remove the current placeholder page that shows the API status, and its test.

### Rules, edge cases and errors

- An address without a language (for example `/boutique`) redirects to the same address under `/fr/`.
- An address that doesn't exist shows Nuxt's default error page for now; the designed "page not found" comes with its own feature.
- The logo is never smaller than about 17px high, and keeps free space around it at least the height of the "T".
- No red text smaller than 24px on bone or black.

### Security and permissions

Nothing new. The dashboard is still open to anyone who can reach it until team sign-in is built; the dev site's password ([D-018](../decisions.md#d-018--how-the-platform-runs-on-the-server)) covers it meanwhile.

### Testing

- **`@tunivibe/ui`:** unit tests for `TvLogo` (capitals, minimum size), `TvIcon` (every name renders, hidden from screen readers) and `TvButton` (link or button, both variants).
- **Store:** tests that `/` redirects to `/fr/`, that `/fr/` and `/en/` render the frame with the right `lang`, and that the language switch keeps the same page.
- **Dashboard:** a test that the frame renders each section's page.
- **By hand:** compare the frames with the light screens of the design, on a computer (1440px wide) and a phone (390px); check keyboard navigation and the focus outline.
- `pnpm build`, `pnpm lint` and `pnpm test` pass.

### Open questions

- None blocking. The about line, contact details and the browser tab icon stay placeholders until they are decided.

---

## 3. Shipped

*Fill in when the feature is done.*

- **Shipped on:** 2026-12-06 (branch `feature/groundwork`)
- **What changed from the design:**
  - The links to each page's other-language version use `@nuxtjs/i18n`'s own setting, `NUXT_PUBLIC_I18N_BASE_URL`, rather than a separate site address.
  - The dashboard switches to its phone layout below 900px wide (the design has no breakpoint for it).
  - The footer's Instagram, e-mail and phone are plain text while they are placeholders, so they are never links to nowhere.
  - The store's header switches to its phone layout below 1080px instead of 940px, so the French menu links never wrap onto two lines.
  - The tab icon is the logo's "T" drawn as a shape in `favicon.svg`; the frameworks' own `favicon.ico` files are gone.
  - The dashboard won't build without `VITE_STORE_URL`, so "Voir la boutique" can never lead nowhere.
  - The dashboard's phone bars follow the design's phone menu: 24px icons, a red line over the current tab, a three-dot "Plus" icon, 60px rows in the panel.
  - While a phone menu is open, the page behind doesn't scroll; after choosing a link in it, the focus goes to the page content.
  - Addresses that only start like `/api` (such as `/api-docs`) are redirected like any other, and a language in capitals (`/FR/homme`) goes to its lowercase address.
  - While a phone menu is open, the page behind it can't be reached with the keyboard, Escape closes it wherever the focus is, and choosing any link closes it, even the page you are already on (found by hand and in review, now tested).
  - **Later the same day, the colours changed:** the reds, the black and the greys in the Design part above were replaced by the burgundy and bone palette ([D-024](../decisions.md#d-024--the-palette-is-burgundy-and-bone)). The current values are in [brand.md](../brand.md#colours).
- **Modules:** [ui](../modules/ui.md), [web-frame](../modules/web-frame.md), [dashboard-frame](../modules/dashboard-frame.md)
