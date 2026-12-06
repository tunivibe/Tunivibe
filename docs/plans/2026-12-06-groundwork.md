# Groundwork Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the shared look package `@tunivibe/ui`, the store's French and English setup, and the empty frames of the store and the dashboard in the light version.

**Architecture:** A new workspace package `packages/ui` holds the CSS variables, the fonts, the icons and three Vue components (`TvLogo`, `TvIcon`, `TvButton`), consumed as source by both apps. The store (Nuxt) adds `@nuxtjs/i18n` with prefixed, per-language addresses and a layout with header, phone menu and footer. The dashboard (Vue + Vite) gets a French-only layout with a side menu, phone bars and one empty page per Phase 1 section.

**Tech Stack:** Vue 3.5, Nuxt 4.7, Vite 8, `@nuxtjs/i18n`, Fontsource (self-hosted Google fonts), Vitest 4, `@vue/test-utils`, `@nuxt/test-utils`, pnpm 12 workspaces, Turborepo.

**Spec:** [docs/features/groundwork.md](../features/groundwork.md). Read it first: it holds the sketches, the colour and type tables, the icon shapes and the address table this plan refers to. The design itself (claude.ai artifact `C2pwobDknMtdH6BtRCHDzJ`, files listed in the spec's "Where the values come from") holds every value the spec doesn't repeat.

## Global Constraints

- TypeScript stays pinned to `~6.0` in every package (D-007). Node 26, pnpm 12; a new dependency with an install script must be listed under `allowBuilds` in `pnpm-workspace.yaml`.
- No request to Google at runtime: fonts come from Fontsource packages, never from `fonts.googleapis.com` (D-021).
- Colours exactly as the spec's table: page `#EDE6DA`, text `#0B0B0B`, muted text and borders `#3A3A3A`, dividers `#A8A29A`, photo background `#D6CFC2`, action `#B3221A` with `#EDE6DA` text, accent `#C9281E`, focus `#0B0B0B`.
- The logo is the text `TUNIVIBE` typed in capitals; never `text-transform`. Font size never under 22px.
- Brand name in all copy: `TUNIVIBE`, in capitals.
- The store opens in French; no browser-language detection. Every store address starts with `/fr/` or `/en/`, with its own words per language (spec's address table).
- The dashboard is French only, with texts written in the components (no translation library).
- No red text under 24px. Focus: a 2px outline in `--tv-focus`, 2px offset.
- Every transition and animation is off under `prefers-reduced-motion: reduce`.
- Icon-only links and buttons carry an `aria-label`; icons themselves are `aria-hidden`.
- Work on branch `feature/groundwork` from `develop`; one commit per task.

## Review Focus

1. **Switching language on a translated address:** on `/fr/notre-histoire`, the "EN" link must lead to `/en/our-story`, not `/en/notre-histoire`. Test in Task 5.
2. **An address without a language, with a query string:** `/notre-histoire?ref=ig` must redirect to `/fr/notre-histoire?ref=ig`, keeping the query (links shared on Instagram carry one). Test in Task 4.
3. **The phone menus with a keyboard:** Escape closes the store's phone menu and the dashboard's "Plus" panel, focus returns to the button that opened it, and `aria-expanded` follows. Tests in Tasks 3 and 5.
4. **A small phone (320px wide):** the store header (menu button, logo at 28px, bag) and the dashboard bars fit without sideways scrolling. Checked by hand in Task 6.
5. **An unknown or reloaded dashboard address:** `/reglages` opened directly shows Réglages; `/nimporte` redirects to `/commandes`. Test in Task 3.

---

## File structure

```
packages/ui/
├── package.json                 @tunivibe/ui: exports src/index.ts and the CSS files
├── tsconfig.json
├── vitest.config.ts
└── src/
    ├── index.ts                 exports TvLogo, TvIcon, TvButton, iconNames, types
    ├── tokens.css               CSS variables (light values), base focus and reduced-motion rules
    ├── dashboard.css            the dashboard's overrides, scoped to .tv-dashboard
    ├── fonts.css                Fontsource imports
    ├── icons.ts                 icon names and their SVG shapes
    ├── TvIcon.vue
    ├── TvLogo.vue
    ├── TvButton.vue
    └── __tests__/               tokens, TvIcon, TvLogo, TvButton specs
apps/dashboard/src/
├── main.ts                      imports the ui CSS
├── App.vue                      AdminLayout around RouterView
├── router/index.ts              the four sections, redirects
├── layout/
│   ├── sections.ts              the section list (label, path, icon)
│   ├── AdminLayout.vue          grid: SideMenu + content, PhoneBars on phones
│   ├── SideMenu.vue
│   └── PhoneBars.vue            top bar, bottom bar, "Plus" panel
├── views/EmptySection.vue       title from the route
└── layout/__tests__/, router/__tests__/
apps/web/
├── nuxt.config.ts               i18n, CSS, transpile, favicon
├── i18n/locales/fr.json, en.json
├── server/middleware/locale-redirect.ts
├── app/app.vue                  NuxtLayout + locale head
├── app/layouts/default.vue      SiteHeader, page, SiteFooter
├── app/components/SiteHeader.vue, PhoneMenu.vue, SiteFooter.vue, PlaceholderPage.vue
├── app/pages/                   index, nouveau-drop, homme, femme, notre-histoire,
│                                aide/livraison, aide/retours, aide/guide-des-tailles,
│                                conditions-de-vente, confidentialite, sac
├── vitest.config.ts
└── test/e2e/i18n.test.ts, test/nuxt/frame.test.ts
```

---

### Task 1: The ui package with its colours, fonts and icons

**Files:**
- Create: `packages/ui/package.json`, `packages/ui/tsconfig.json`, `packages/ui/vitest.config.ts`
- Create: `packages/ui/src/tokens.css`, `packages/ui/src/dashboard.css`, `packages/ui/src/fonts.css`, `packages/ui/src/icons.ts`, `packages/ui/src/TvIcon.vue`, `packages/ui/src/index.ts`
- Test: `packages/ui/src/__tests__/tokens.spec.ts`, `packages/ui/src/__tests__/TvIcon.spec.ts`

**Interfaces:**
- Produces:
  - `type TvIconName = 'menu' | 'search' | 'account' | 'bag' | 'close' | 'pay-on-delivery' | 'delivery' | 'returns' | 'instagram' | 'orders' | 'hoodies' | 'drops' | 'settings' | 'external'`
  - `const iconNames: readonly TvIconName[]`
  - `TvIcon` props `{ name: TvIconName; size?: number /* default 24 */ }`
  - CSS entry points `@tunivibe/ui/tokens.css`, `@tunivibe/ui/dashboard.css`, `@tunivibe/ui/fonts.css`
  - Variables: `--tv-page`, `--tv-text`, `--tv-text-muted`, `--tv-border`, `--tv-divider`, `--tv-photo`, `--tv-action`, `--tv-on-action`, `--tv-accent`, `--tv-focus`, `--tv-font-display`, `--tv-font-hand`, `--tv-font-body`, `--tv-size-hero`, `--tv-size-statement`, `--tv-size-page-title`, `--tv-size-home-section`, `--tv-size-section`, `--tv-size-body`, `--tv-size-lead`, `--tv-size-small`, `--tv-content-width`, `--tv-gutter`, `--tv-section-space`, `--tv-radius`, `--tv-ease`, `--tv-dur-press`, `--tv-dur-hover`, `--tv-dur-enter`

- [ ] **Step 1: Create the branch**

Run: `git switch develop && git switch -c feature/groundwork`
Expected: `Switched to a new branch 'feature/groundwork'`

- [ ] **Step 2: Create the package and install its tools**

`package.json`: name `@tunivibe/ui`, `"private": true`, `"type": "module"`, `"exports": { ".": "./src/index.ts", "./tokens.css": "./src/tokens.css", "./dashboard.css": "./src/dashboard.css", "./fonts.css": "./src/fonts.css" }`, scripts `"test": "vitest run"`, `"lint": "oxlint . && vue-tsc --noEmit"`. Peer dependency `vue`. Dependencies `@fontsource/archivo`, `@fontsource/sedgwick-ave`, `@fontsource/sedgwick-ave-display`. Dev dependencies: `vue`, `typescript@~6.0`, `vue-tsc`, `vitest`, `@vitejs/plugin-vue`, `@vue/test-utils`, `jsdom`, `oxlint`, `@vue/tsconfig`.

Run: `pnpm view @fontsource/sedgwick-ave-display version && pnpm install`
Expected: a version number, then the install ends with `Done`.

- [ ] **Step 3: Write the failing tests**

```ts
// tokens.spec.ts — reads the CSS files as text
it.each([
  ['--tv-page', '#EDE6DA'], ['--tv-text', '#0B0B0B'], ['--tv-text-muted', '#3A3A3A'],
  ['--tv-border', '#3A3A3A'], ['--tv-divider', '#A8A29A'], ['--tv-photo', '#D6CFC2'],
  ['--tv-action', '#B3221A'], ['--tv-on-action', '#EDE6DA'], ['--tv-accent', '#C9281E'],
  ['--tv-focus', '#0B0B0B'],
])('tokens.css sets %s to %s', (name, value) => {
  expect(tokens).toMatch(new RegExp(`${name}:\\s*${value};`, 'i'))
})
it('turns motion off when the visitor asks for less motion', () => {
  expect(tokens).toContain('@media (prefers-reduced-motion: reduce)')
})
it('never loads fonts from Google', () => {
  expect(fonts).not.toMatch(/googleapis|gstatic/)
})
```

```ts
// TvIcon.spec.ts
it.each(iconNames)('renders %s as a 24×24 icon hidden from screen readers', (name) => {
  const svg = mount(TvIcon, { props: { name } }).find('svg')
  expect(svg.attributes()).toMatchObject({ viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', width: '24', height: '24' })
  expect(svg.element.children.length).toBeGreaterThan(0)
})
it('takes a size', () => {
  expect(mount(TvIcon, { props: { name: 'orders', size: 20 } }).find('svg').attributes('width')).toBe('20')
})
it('has the fourteen icons of the design', () => {
  expect(iconNames).toHaveLength(14)
})
```

- [ ] **Step 4: Run the tests to see them fail**

Run: `pnpm --filter @tunivibe/ui test`
Expected: FAIL (files not found).

- [ ] **Step 5: Write `tokens.css`, `dashboard.css`, `fonts.css`, `icons.ts`, `TvIcon.vue`, `index.ts`**

- `tokens.css`: the variables on `:root` with the light values (spec's colour and type tables); `--tv-gutter: 32px`, then `20px` at `max-width: 720px` and `16px` at `max-width: 560px`; `--tv-content-width: 1280px`; `--tv-section-space: 96px`; `--tv-radius: 2px`; `--tv-ease: cubic-bezier(0.23, 1, 0.32, 1)`; durations 120ms / 160ms / 240ms. Base rules: `body` on `--tv-page` with `--tv-text`, Archivo 16px, line height 1.5, font smoothing; `:focus-visible { outline: 2px solid var(--tv-focus); outline-offset: 2px }`; a reduced-motion block that removes every transition and animation.
- `dashboard.css`: `.tv-dashboard { --tv-size-body: 15px; --tv-size-page-title: 28px; }`.
- `fonts.css`: `@import` of Archivo 400 and 600 (normal width), Sedgwick Ave 400 and Sedgwick Ave Display 400 from the Fontsource packages.
- `icons.ts`: a map from each name to its SVG children. The nine store icons are in the spec's icon table. The dashboard ones, from the design:
  - `orders`: `<path d="M3.75 7.5 L12 3.5 L20.25 7.5 V16.5 L12 20.5 L3.75 16.5 Z"/><path d="M3.75 7.5 L12 11.5 L20.25 7.5"/><path d="M12 11.5 V20.5"/>`
  - `hoodies`: `<path d="M3.75 3.75 H11.5 L20.25 12.5 L12.5 20.25 L3.75 11.5 Z"/><path d="M7.5 7.75 H8"/>`
  - `drops`: `<path d="M3.75 5.75 H20.25 V20.25 H3.75 Z"/><path d="M3.75 10 H20.25"/><path d="M8 3.25 V7"/><path d="M16 3.25 V7"/>`
  - `settings`: `<path d="M3 7 H13"/><path d="M17 7 H21"/><path d="M3 17 H7"/><path d="M11 17 H21"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>`
  - `external`: `<path d="M14 4.75 H19.25 V10"/><path d="M19.25 4.75 L11 13"/><path d="M17 13.5 V19.25 H4.75 V7 H10.5"/>`
- `TvIcon.vue`: an `<svg>` with `fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: square; stroke-linejoin: miter`, rendering the shapes as real elements (not `v-html`).

- [ ] **Step 6: Run the tests to see them pass**

Run: `pnpm --filter @tunivibe/ui test && pnpm --filter @tunivibe/ui lint`
Expected: all tests PASS; lint reports no errors.

- [ ] **Step 7: Commit**

```bash
git add packages/ui pnpm-lock.yaml pnpm-workspace.yaml
git commit -m "Add the @tunivibe/ui package with the colours, fonts and icons"
```

---

### Task 2: The logo and the button

**Files:**
- Create: `packages/ui/src/TvLogo.vue`, `packages/ui/src/TvButton.vue`
- Modify: `packages/ui/src/index.ts`
- Test: `packages/ui/src/__tests__/TvLogo.spec.ts`, `packages/ui/src/__tests__/TvButton.spec.ts`

**Interfaces:**
- Consumes: the variables of Task 1.
- Produces:
  - `TvLogo` props `{ size?: number /* font size in px, default 32, never under 22 */ }`; renders `<span class="tv-logo">TUNIVIBE</span>`; colour inherited.
  - `TvButton` props `{ variant?: 'primary' | 'secondary' /* default primary */; size?: 'lg' | 'md' | 'sm' /* 56, 44, 36px; default lg */; href?: string; as?: string | Component; type?: 'button' | 'submit' /* default button */ }`; renders `as` when given (passing the other attributes, such as `to`), otherwise `<a>` when `href` is set, otherwise `<button>`. Classes `tv-button tv-button--{variant} tv-button--{size}`.

- [ ] **Step 1: Write the failing tests**

```ts
// TvLogo.spec.ts
it('is the word TUNIVIBE typed in capitals', () => {
  expect(mount(TvLogo).text()).toBe('TUNIVIBE')
})
it('is 32px by default', () => {
  expect(mount(TvLogo).attributes('style')).toContain('font-size: 32px')
})
it('never goes under 22px', () => {
  expect(mount(TvLogo, { props: { size: 12 } }).attributes('style')).toContain('font-size: 22px')
})
```

```ts
// TvButton.spec.ts
it('is a button by default', () => {
  const w = mount(TvButton, { slots: { default: 'Passer la commande' } })
  expect(w.element.tagName).toBe('BUTTON')
  expect(w.attributes('type')).toBe('button')
  expect(w.classes()).toEqual(expect.arrayContaining(['tv-button--primary', 'tv-button--lg']))
  expect(w.text()).toBe('Passer la commande')
})
it('is a link when given an address', () => {
  const w = mount(TvButton, { props: { href: '/fr/homme' } })
  expect(w.element.tagName).toBe('A')
  expect(w.attributes('href')).toBe('/fr/homme')
})
it('renders the given component with its attributes', () => {
  const Link = defineComponent({ props: ['to'], template: '<a :href="to"><slot /></a>' })
  const w = mount(TvButton, { props: { as: Link, variant: 'secondary', size: 'md' }, attrs: { to: '/hoodies' } })
  expect(w.find('a').attributes('href')).toBe('/hoodies')
  expect(w.classes()).toEqual(expect.arrayContaining(['tv-button--secondary', 'tv-button--md']))
})
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `pnpm --filter @tunivibe/ui test`
Expected: FAIL (components missing).

- [ ] **Step 3: Write `TvLogo.vue` and `TvButton.vue`, export them from `index.ts`**

- `TvLogo`: Sedgwick Ave Display 400, line height 1.1, no letter spacing, `white-space: nowrap`, size from the prop as an inline `font-size` clamped with `Math.max(22, size)`.
- `TvButton`: Archivo 600, 16px (15px for `md`, 14px for `sm`), 2px radius, a 2px border, `padding: 0 32px` (18px for `md`, 12px for `sm`); pressed `transform: scale(0.98)` over 120ms; colours over 160ms. Primary: `--tv-action` with `--tv-on-action` text; hover: `--tv-text` background with `--tv-page` text. Secondary: transparent, border and text in `--tv-text`; hover: `--tv-text` background with `--tv-page` text.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @tunivibe/ui test && pnpm --filter @tunivibe/ui lint`
Expected: PASS; no lint errors.

- [ ] **Step 5: Commit**

```bash
git add packages/ui
git commit -m "Add the TUNIVIBE logo and button to the ui package"
```

---

### Task 3: The dashboard's frame

**Files:**
- Modify: `apps/dashboard/package.json` (add `@tunivibe/ui: workspace:*`), `apps/dashboard/src/main.ts`, `apps/dashboard/src/App.vue`, `apps/dashboard/src/router/index.ts`, `apps/dashboard/env.d.ts`, `apps/dashboard/.env.example`, `apps/dashboard/index.html` (lang `fr`, favicon)
- Create: `apps/dashboard/src/layout/sections.ts`, `AdminLayout.vue`, `SideMenu.vue`, `PhoneBars.vue`, `apps/dashboard/src/views/EmptySection.vue`
- Delete: `apps/dashboard/src/views/HomeView.vue`, `apps/dashboard/src/views/__tests__/HomeView.spec.ts`, `apps/dashboard/src/lib/api.ts` (no longer used)
- Test: `apps/dashboard/src/router/__tests__/router.spec.ts`, `apps/dashboard/src/layout/__tests__/SideMenu.spec.ts`, `apps/dashboard/src/layout/__tests__/PhoneBars.spec.ts`

**Interfaces:**
- Consumes: `TvLogo`, `TvIcon`, `@tunivibe/ui/fonts.css`, `tokens.css`, `dashboard.css`.
- Produces:
  - `sections: { name: 'commandes' | 'hoodies' | 'drops' | 'reglages'; label: string; path: string; icon: TvIconName }[]` in that order, labels `Commandes`, `Hoodies`, `Drops`, `Réglages`, icons `orders`, `hoodies`, `drops`, `settings`.
  - `createAppRouter(history: RouterHistory): Router` in `router/index.ts` (the default export is `createAppRouter(createWebHistory(import.meta.env.BASE_URL))`).
  - Routes `/commandes`, `/hoodies`, `/drops`, `/reglages`, each with `meta.title` = its label and component `EmptySection`; `/` and any unknown address redirect to `/commandes`.
  - `import.meta.env.VITE_STORE_URL` (local value `http://localhost:3000/fr/`): the address of "Voir la boutique".

- [ ] **Step 1: Write the failing tests**

```ts
// router.spec.ts — createAppRouter(createMemoryHistory()) exported from router/index.ts
it('opens Commandes from /', async () => { await router.push('/'); expect(router.currentRoute.value.path).toBe('/commandes') })
it('sends an unknown address to Commandes', async () => { await router.push('/nimporte'); expect(router.currentRoute.value.path).toBe('/commandes') })
it('opens Réglages directly', async () => {
  await router.push('/reglages')
  expect(router.currentRoute.value.meta.title).toBe('Réglages')
})
```

```ts
// SideMenu.spec.ts — mounted with the router at /drops and VITE_STORE_URL stubbed to https://tuni-vibe.com/fr/
it('lists the Phase 1 sections in order', () => {
  expect(w.findAll('nav[aria-label="Sections"] a').map((a) => a.text())).toEqual(['Commandes', 'Hoodies', 'Drops', 'Réglages'])
})
it('marks the current section', () => {
  expect(w.find('a[aria-current="page"]').text()).toBe('Drops')
})
it('opens the store in a new tab', () => {
  const shop = w.find('a[target="_blank"]')
  expect(shop.text()).toBe('Voir la boutique')
  expect(shop.attributes('href')).toBe('https://tuni-vibe.com/fr/')
  expect(shop.attributes('rel')).toContain('noopener')
})
```

```ts
// PhoneBars.spec.ts — attachTo: document.body
it('shows Commandes, Hoodies and Plus in the bottom bar', () => {
  expect(w.findAll('[data-test="bottom-bar"] > *').map((e) => e.text())).toEqual(['Commandes', 'Hoodies', 'Plus'])
})
it('opens Plus with every section and the store link', async () => {
  const plus = w.get('button[aria-controls="plus-panel"]')
  await plus.trigger('click')
  expect(plus.attributes('aria-expanded')).toBe('true')
  expect(w.get('#plus-panel').text()).toContain('Drops')
  expect(w.get('#plus-panel').text()).toContain('Réglages')
  expect(w.get('#plus-panel').text()).toContain('Voir la boutique')
})
it('closes Plus with Escape and gives focus back', async () => {
  await plus.trigger('click')
  await w.get('#plus-panel').trigger('keydown', { key: 'Escape' })
  expect(plus.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(plus.element)
})
it('closes Plus after choosing a section', async () => {
  await plus.trigger('click')
  await router.push('/reglages'); await flushPromises()
  expect(plus.attributes('aria-expanded')).toBe('false')
})
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `pnpm --filter @tunivibe/dashboard test`
Expected: FAIL (modules missing).

- [ ] **Step 3: Build the frame**

- `router/index.ts`: export `createAppRouter(history)` and the default router built with `createWebHistory`. After each navigation, set `document.title` to `` `${meta.title} · TUNIVIBE Admin` ``.
- `AdminLayout.vue`: wrapper `.tv-dashboard`; a grid `248px minmax(0, 1fr)` on computers; below 900px wide (my call), the side menu is hidden and `PhoneBars` shows. Content: `padding: 28px 40px 72px`, `max-width: 1112px`.
- `SideMenu.vue`: sticky, `padding: 20px 16px 16px`, divider on the right. Logo row: `TvLogo` at 28px with "Admin" (13px, 600, muted) after it. `nav[aria-label="Sections"]`: each link 44px high, `padding: 0 12px`, gap 12px, 20px icon, Archivo 600; hover background `rgba(11, 11, 11, 0.06)`; current `aria-current="page"` with `--tv-text` background and `--tv-page` text. At the bottom, after a divider: "Voir la boutique" with the `external` icon.
- `PhoneBars.vue`: a top bar with the logo; a bottom bar (`data-test="bottom-bar"`) with Commandes, Hoodies (links with their icons) and a "Plus" button controlling `#plus-panel`: the full list of sections and "Voir la boutique", as in the design's phone menu.
- `EmptySection.vue`: `<h1>` with the route's `meta.title`, Archivo 600, 28px, letter spacing −0.01em.
- `main.ts`: import the three ui CSS files before mounting.
- `.env.example` and `env.d.ts`: add `VITE_STORE_URL=http://localhost:3000/fr/`.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @tunivibe/dashboard test && pnpm --filter @tunivibe/dashboard build && pnpm --filter @tunivibe/dashboard lint`
Expected: PASS; the build and lint succeed.

- [ ] **Step 5: Commit**

```bash
git add apps/dashboard
git commit -m "Build the dashboard's frame in French with the TUNIVIBE look"
```

---

### Task 4: The store in French and English

**Files:**
- Modify: `apps/web/package.json` (add `@tunivibe/ui: workspace:*`, `@nuxtjs/i18n`; dev: `vitest`, `@nuxt/test-utils`, `@vue/test-utils`, `happy-dom`; script `"test": "vitest run"`), `apps/web/nuxt.config.ts`, `apps/web/app/app.vue`, `apps/web/.env.example`
- Create: `apps/web/i18n/locales/fr.json`, `en.json`, `apps/web/server/middleware/locale-redirect.ts`, `apps/web/app/components/PlaceholderPage.vue`, the eleven pages of the spec's address table, `apps/web/vitest.config.ts`
- Delete: the current `apps/web/app/pages/index.vue` content (API status)
- Test: `apps/web/test/e2e/i18n.test.ts`

**Interfaces:**
- Consumes: `@tunivibe/ui/fonts.css`, `tokens.css`.
- Produces:
  - Pages named by their French file path: `index`, `nouveau-drop`, `homme`, `femme`, `notre-histoire`, `aide/livraison`, `aide/retours`, `aide/guide-des-tailles`, `conditions-de-vente`, `confidentialite`, `sac`; the English addresses from the spec's table set in `nuxt.config.ts` (`customRoutes: 'config'`, `pages` map).
  - `PlaceholderPage` props `{ title: string }`: an `<h1>` in Sedgwick Ave Display at `--tv-size-page-title` and a `<title>` of `` `${title} · TUNIVIBE` ``.
  - Translation keys `page.newDrop`, `page.men`, `page.women`, `page.story`, `page.delivery`, `page.returns`, `page.sizeGuide`, `page.terms`, `page.privacy`, `page.bag` (texts in Task 5's table).
  - `runtimeConfig.public.siteUrl` (`NUXT_PUBLIC_SITE_URL`, local `http://localhost:3000`), used as the i18n `baseUrl` for the alternate-language links.

- [ ] **Step 1: Write the failing test**

```ts
// test/e2e/i18n.test.ts — await setup({ rootDir: fileURLToPath(new URL('../..', import.meta.url)) })
const get = (path: string) => fetch(url(path), { redirect: 'manual' })

it('opens the store in French', async () => {
  const res = await get('/')
  expect(res.status).toBe(302)
  expect(res.headers.get('location')).toBe('/fr/')
})
it('sends an address without a language to French, keeping the query', async () => {
  const res = await get('/notre-histoire?ref=ig')
  expect(res.status).toBe(302)
  expect(res.headers.get('location')).toBe('/fr/notre-histoire?ref=ig')
})
it.each([['/fr/', 'fr'], ['/en/', 'en']])('%s is in its language', async (path, lang) => {
  expect(await $fetch(path)).toMatch(new RegExp(`<html[^>]* lang="${lang}`))
})
it('uses its own words in each language', async () => {
  expect((await get('/en/our-story')).status).toBe(200)
  expect((await get('/en/notre-histoire')).status).toBe(404)
  expect((await get('/fr/aide/guide-des-tailles')).status).toBe(200)
  expect((await get('/en/help/size-guide')).status).toBe(200)
})
it('tells search engines where the other language is', async () => {
  expect(await $fetch('/fr/notre-histoire')).toMatch(/<link[^>]+hreflang="en"[^>]+href="http:\/\/localhost:3000\/en\/our-story"/)
})
```

- [ ] **Step 2: Run the test to see it fail**

Run: `pnpm --filter @tunivibe/web test`
Expected: FAIL (redirect and pages missing).

- [ ] **Step 3: Set up the languages and the pages**

- `nuxt.config.ts`: modules add `@nuxtjs/i18n`; `css: ['@tunivibe/ui/fonts.css', '@tunivibe/ui/tokens.css']`; `build.transpile: ['@tunivibe/ui']`; drop `htmlAttrs.lang`; favicon: the design's red "T" on black as an inline SVG `link rel="icon"`. `i18n`: `strategy: 'prefix'`, `defaultLocale: 'fr'`, locales `fr` (`language: 'fr'`, file `fr.json`) and `en` (`language: 'en'`, file `en.json`), `detectBrowserLanguage: false`, `baseUrl` from `NUXT_PUBLIC_SITE_URL`, `customRoutes: 'config'` with the English address of each page. Check the installed version's docs for the exact option names.
- `server/middleware/locale-redirect.ts`: for a GET whose path does not start with `/fr/`, `/en/` (or equal `/fr`, `/en`), `/_nuxt`, `/__nuxt`, `/api`, and has no file extension, send a 302 to `/fr` + path + query (`/` goes to `/fr/`).
- `app.vue`: `<NuxtLayout><NuxtPage /></NuxtLayout>`, with `useLocaleHead()` applied through `useHead` (lang attribute, alternate links).
- Each page: `<PlaceholderPage :title="$t('page.…')" />`; the home page: a visually hidden `<h1>TUNIVIBE</h1>`.
- `.env.example`: add `NUXT_PUBLIC_SITE_URL=http://localhost:3000`.

- [ ] **Step 4: Run the test to see it pass**

Run: `pnpm --filter @tunivibe/web test && pnpm --filter @tunivibe/web build && pnpm --filter @tunivibe/web lint`
Expected: PASS; build and lint succeed.

- [ ] **Step 5: Commit**

```bash
git add apps/web pnpm-lock.yaml
git commit -m "Serve the store in French and English with its own words per language"
```

---

### Task 5: The store's frame

**Files:**
- Create: `apps/web/app/layouts/default.vue`, `apps/web/app/components/SiteHeader.vue`, `PhoneMenu.vue`, `SiteFooter.vue`
- Modify: `apps/web/i18n/locales/fr.json`, `en.json`, `apps/web/vitest.config.ts` (add the `nuxt` environment project)
- Test: `apps/web/test/nuxt/frame.test.ts`, `apps/web/test/e2e/i18n.test.ts`

**Interfaces:**
- Consumes: `TvLogo`, `TvIcon`, the pages and keys of Task 4, `useLocalePath`, `useSwitchLocalePath`.
- Produces: the default layout used by every page.

**Texts** (keys in `fr.json` / `en.json`):

| Key | French | English |
|-----|--------|---------|
| `page.newDrop` / `page.men` / `page.women` / `page.story` | Nouveau drop / Homme / Femme / Notre histoire | New drop / Men / Women / Our story |
| `page.delivery` / `page.returns` / `page.sizeGuide` | Livraison / Retours / Guide des tailles | Delivery / Returns / Size guide |
| `page.terms` / `page.privacy` / `page.bag` | Conditions de vente / Confidentialité / Sac | Terms of sale / Privacy / Bag |
| `header.menu` / `header.close` / `header.bag` / `header.language` | Menu / Fermer / Sac / Langue | Menu / Close / Bag / Language |
| `footer.shop` / `footer.help` / `footer.contact` | Boutique / Aide / Contact | Shop / Help / Contact |
| `footer.about` | [Phrase sur TUNIVIBE] | [About line] |
| `footer.email` / `footer.phone` / `footer.instagram` | [e-mail] / [téléphone] / @[compte_instagram] | [email] / [phone] / @[instagram_account] |
| `footer.copyright` | © [ANNÉE] TUNIVIBE | © [YEAR] TUNIVIBE |

- [ ] **Step 1: Write the failing tests**

```ts
// test/nuxt/frame.test.ts — environment 'nuxt', mountSuspended(Component, { route })
it('shows the menu links in French', async () => {
  const header = await mountSuspended(SiteHeader, { route: '/fr/' })
  const links = header.findAll('nav[aria-label="Menu principal"] a')
  expect(links.map((a) => a.text())).toEqual(['Nouveau drop', 'Homme', 'Femme', 'Notre histoire'])
  expect(links.map((a) => a.attributes('href'))).toEqual(['/fr/nouveau-drop', '/fr/homme', '/fr/femme', '/fr/notre-histoire'])
})
it('switches to the same page in English, with its English address', async () => {
  const header = await mountSuspended(SiteHeader, { route: '/fr/notre-histoire' })
  expect(header.get('a[hreflang="en"]').attributes('href')).toBe('/en/our-story')
  expect(header.get('a[hreflang="fr"]').attributes('aria-current')).toBe('true')
})
it('shows the bag but no search or account yet', async () => {
  const header = await mountSuspended(SiteHeader, { route: '/fr/' })
  expect(header.get('a[aria-label="Sac"]').attributes('href')).toBe('/fr/sac')
  expect(header.find('[aria-label="Rechercher"]').exists()).toBe(false)
  expect(header.find('[aria-label="Mon compte"]').exists()).toBe(false)
})
it('opens and closes the phone menu from the keyboard', async () => {
  const menu = await mountSuspended(PhoneMenu, { route: '/fr/', attachTo: document.body })
  const button = menu.get('button[aria-controls="phone-menu"]')
  await button.trigger('click')
  expect(button.attributes('aria-expanded')).toBe('true')
  await menu.get('#phone-menu').trigger('keydown', { key: 'Escape' })
  expect(button.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(button.element)
})
it('lists the help and legal links in the footer', async () => {
  const footer = await mountSuspended(SiteFooter, { route: '/fr/' })
  for (const href of ['/fr/aide/livraison', '/fr/aide/retours', '/fr/aide/guide-des-tailles', '/fr/conditions-de-vente', '/fr/confidentialite']) {
    expect(footer.find(`a[href="${href}"]`).exists()).toBe(true)
  }
  expect(footer.text()).toContain('© [ANNÉE] TUNIVIBE')
})
```

```ts
// add to test/e2e/i18n.test.ts
it('renders the frame in English', async () => {
  const html = await $fetch('/en/')
  expect(html).toContain('New drop')
  expect(html).toContain('Terms of sale')
})
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `pnpm --filter @tunivibe/web test`
Expected: FAIL (components missing).

- [ ] **Step 3: Build the header, the phone menu and the footer**

Values from the spec's "How it works" and the design's `Home-v4-light.dc.html`:
- `SiteHeader`: sticky, 72px plus a 1px `--tv-divider` line, on `--tv-page`; a grid `1fr auto 1fr` inside the content width; `TvLogo` (32px, 28px below 560px) centred, linking to the home page; `nav[aria-label="Menu principal"]` (English: `Main menu`) on the left (Archivo 600 16px, gap 32px, 44px targets; underline 2px offset 8px: transparent, `--tv-divider` on hover, `--tv-accent` with `aria-current`); on the right the language links (`FR` / `EN`, 14px, `hreflang` and `lang` set, the other one in `--tv-text-muted`, current with `aria-current="true"`) built with `useSwitchLocalePath`, and the bag link (`TvIcon` `bag`, 44px target, `aria-label` = `header.bag`). Below 940px the nav and language links hide and `PhoneMenu` shows; below 560px the header is 60px.
- `PhoneMenu`: a menu button (`menu` / `close` icon, `aria-controls="phone-menu"`, `aria-expanded`), and `#phone-menu` full screen under the header: the four links (Archivo 600 24px, 64px rows with a divider), then `header.language` and two 48px buttons "Français" / "English" (current filled with `--tv-text`). Escape and choosing a link close it; focus returns to the button.
- `SiteFooter`: on `--tv-page`, divider above; columns `repeat(auto-fit, minmax(180px, 1fr))`, gap 40px 32px, padding 72px top 56px bottom: about text, Boutique (the three shop links), Aide (the three help links), Contact (Instagram with its icon, e-mail, phone); headings 14px 600 `--tv-text-muted`; links 44px with a red underline on hover. Then a divider and a 14px line: copyright, Conditions de vente, Confidentialité. Then the logo across the full width (`font-size: 27.5cqw` in a container, as in the design).
- `layouts/default.vue`: header, `<main>`, footer; the page column takes the remaining height so the footer sits at the bottom.

- [ ] **Step 4: Run the tests to see them pass**

Run: `pnpm --filter @tunivibe/web test && pnpm --filter @tunivibe/web build && pnpm --filter @tunivibe/web lint`
Expected: PASS; build and lint succeed.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "Add the store's header, phone menu and footer"
```

---

### Task 6: Check against the design, document, and finish

**Files:**
- Create: `docs/modules/ui.md`, `docs/modules/web-frame.md`, `docs/modules/dashboard-frame.md`
- Modify: `docs/modules/README.md`, `docs/architecture.md` (repository layout with `packages/ui`; tech stack rows with the installed versions of `@nuxtjs/i18n`, Fontsource and `@nuxt/test-utils`; configuration rows for `VITE_STORE_URL` and `NUXT_PUBLIC_SITE_URL`, local and server values), `docs/features/groundwork.md` (Shipped part), `docs/roadmap.md` (status `Done`), `README.md` (nothing to add unless a command changed)

- [ ] **Step 1: Run everything**

Run: `pnpm install && pnpm build && pnpm lint && pnpm test`
Expected: every task succeeds.

- [ ] **Step 2: Compare with the design by hand**

Run `pnpm dev`, open the store at `/fr/`, `/en/our-story` and the dashboard at `/commandes` in the browser pane, at 1440px, 390px and 320px wide, next to the design's `Home-v4-light`, `Home-phone-light`, `Admin-orders-light` and `Admin-menu-phone-light`. Expected: same colours, fonts, sizes and spacing; no sideways scrolling at 320px; the focus outline visible when tabbing; the network panel shows no request to Google.

- [ ] **Step 3: Write the docs**

Each module page follows `docs/modules/_template.md`. The Shipped part of the feature file lists what changed from the design, if anything.

- [ ] **Step 4: Commit**

```bash
git add docs README.md
git commit -m "Document the groundwork and mark it done"
```
