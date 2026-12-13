# Architecture

> **Last updated:** 2026-12-13

## Overview

```mermaid
flowchart LR
    customer([Customer's browser]) --> web["Web store<br/>Nuxt · port 3000"]
    team([Team member's browser]) --> dash["Dashboard<br/>Vue + Vite · port 5173"]
    web -- "HTTP / JSON" --> api["API<br/>NestJS · port 4000"]
    dash -- "HTTP / JSON" --> api
    api -- "Prisma" --> db[("PostgreSQL 18")]
```

- The **web store** renders pages on its server first (server-side rendering), so it calls the API both from the Nuxt server and from the customer's browser.
- The **dashboard** is a single-page app: it runs only in the browser and calls the API from there.
- The **API** is the only part that talks to the database.

## Apps

| App | Folder | Stack | Dev URL | Purpose |
|-----|--------|-------|---------|---------|
| Web store | `apps/web` | Nuxt 4, Vue 3, Pinia | http://localhost:3000 | Where customers browse and buy |
| Dashboard | `apps/dashboard` | Vue 3 + Vite, Vue Router, Pinia | http://localhost:5173 | Where the team runs the business |
| API | `apps/api` | NestJS 12, Prisma 7 | http://localhost:4000/api | Business logic and data |
| Database | `docker-compose.yml` | PostgreSQL 18 (Docker) | localhost:5432 | Stores everything |

## Repository layout

```
TunivibePlatform/
├── apps/
│   ├── api/                 NestJS API
│   │   ├── prisma/          database schema (schema.prisma) and migrations
│   │   ├── src/             modules: one folder per module
│   │   └── test/            end-to-end tests
│   ├── web/                 Nuxt web store
│   │   └── app/             pages, components, layouts
│   └── dashboard/           Vue + Vite admin dashboard
│       └── src/             layout, views, router, API client, session
├── packages/
│   ├── ui/                  the shared look: colours, fonts, icons, logo, button
│   └── schemas/             the shared data rules (Zod), used by the API and the dashboard
├── docs/                    this documentation
├── docker-compose.yml       local PostgreSQL
├── package.json             root scripts (dev, build, lint, test, db:*)
├── pnpm-workspace.yaml      workspace + allowed install scripts
└── turbo.json               how tasks run across apps
```

## Tech stack

Versions installed on 2026-12-05.

| Tool | Version | Used for |
|------|---------|----------|
| Node.js | 26.14 (LTS) | Runs everything |
| pnpm | 12.26 | Package manager, workspaces |
| Turborepo | 2.11 | Runs `dev`, `build`, `lint`, `test` across apps |
| TypeScript | 6.0 | All three apps (see [decisions](decisions.md#d-007--typescript-pinned-to-60)) |
| Nuxt | 4.7 | Web store |
| Vue | 3.5 | Web store and dashboard |
| Vue Router | 5.6 | Dashboard routing (Nuxt uses its own file-based routing) |
| Pinia | 4.1 | State (bag, user session, ...) in store and dashboard |
| Vite | 8.4 | Dashboard build and dev server |
| @nuxtjs/i18n | 10.8 | The store in French and English ([D-021](decisions.md#d-021--how-the-look-and-the-languages-are-built)) |
| Fontsource | 5.3 | The fonts, served from our own server |
| NestJS | 12.6 | API framework |
| Prisma | 7.10 | Database access and migrations |
| Zod | 4.6 | Data rules shared by the API and the dashboard (`@tunivibe/schemas`, [D-023](decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)) |
| @nestjs/jwt | 12.0 | The team's access tokens ([D-022](decisions.md#d-022--team-sign-in-uses-tokens-jwt)) |
| @nestjs/throttler | 6.8 | At most 10 sign-in requests a minute per IP; 60 bag holds per 10 minutes per IP; 30 order tries per 10 minutes per IP |
| cookie-parser | 1.4 | Reads the sign-in cookies |
| sharp | 0.35 | Prepares the photos: size, orientation, no hidden data |
| SortableJS | 1.15 | Dragging photos in the dashboard, with the mouse or a finger |
| Brevo | API v3 | Sends e-mails ([D-019](decisions.md#d-019--emails-are-sent-through-brevo)) |
| @nestjs/swagger | 12.1 | Live API reference at `/api/docs` |
| prisma-markdown | 4.0 | Generates the database diagram in [database.md](database.md) |
| PostgreSQL | 18.7 | Database |
| Vitest | 4.1 | Tests (API, dashboard, `@tunivibe/ui`, store) |
| @nuxt/test-utils | 4.4 | The store's tests, in a real Nuxt app |
| ESLint / oxlint | 10.16 / 1.82 | Linting |

## How the apps talk to the API

- All API routes start with `/api` (for example `GET /api/health`).
- The API only accepts browser requests from the addresses listed in `CORS_ORIGINS` (the store and the dashboard).
- The web store reads the API address from `NUXT_PUBLIC_API_BASE`; the dashboard from `VITE_API_BASE_URL`.
- The store's routes sit under `/api/store/`: public, read only, never cached, and they only show what is on sale ([modules/api-store.md](modules/api-store.md)). The store renders the home page and the shop on its server from them; the browser asks again only when a countdown reaches zero (and the shop when a customer asks to try again). The shop's filters run in the store, on the hoodies of one door. Pieces held in bags count as sold out on these routes.
- **The bag's routes** sit under `/api/store/bag` ([modules/api-bag.md](modules/api-bag.md)): public, never cached, reached by the bag's secret in the `X-Bag` header (the browser draws it and keeps it; the API stores only its hash). Only the browser calls them: the store's server never knows a bag.
- **Placing an order** is `POST /api/store/orders` ([modules/api-orders.md](modules/api-orders.md)), with the bag's secret, and the checkout reads the delivery prices from `GET /api/store/delivery` ([modules/api-settings.md](modules/api-settings.md)): public, never cached, called by the browser only. The team's orders sit under `/api/admin/orders` and Réglages under `/api/admin/settings`.
- The dashboard's calls carry the team's sign-in cookies (`credentials: 'include'`); every dashboard route sits under `/api/admin/` and needs a signed-in team member ([modules/api-auth.md](modules/api-auth.md)).
- Every endpoint is listed, with its request and response, in the live API reference at http://localhost:4000/api/docs (raw OpenAPI JSON at `/api/docs-json`). It is generated from the NestJS code, so it is always current.

## Configuration

Each app has its own `.env` file (not committed) and a `.env.example` (committed) that lists every variable.

| App | Variable | Meaning | Local value |
|-----|----------|---------|-------------|
| API | `PORT` | Port the API listens on | `4000` |
| API | `API_DOCS` | `true` forces the API reference on (it is on by default except when `NODE_ENV=production`) | empty |
| API | `DATABASE_URL` | PostgreSQL connection string | see `apps/api/.env.example` |
| API | `CORS_ORIGINS` | Browser addresses allowed to call the API, comma-separated | `http://localhost:3000,http://localhost:5173` |
| API | `AUTH_JWT_SECRET` | Signs the team's access tokens; at least 32 characters; the API refuses to start without it | a random value (see `.env.example`) |
| API | `DASHBOARD_URL` | The dashboard's address: links in e-mails, and the only `Origin` allowed to call `/api/auth/*` | `http://localhost:5173` |
| API | `BREVO_API_KEY` | Brevo's key; empty means e-mails are printed in the terminal instead of sent | empty |
| API | `EMAIL_FROM` | Sender of the e-mails | `TUNIVIBE <noreply@tuni-vibe.com>` |
| API | `PHOTOS_DIR` | The folder where photos are kept | `./storage/photos` (not committed) |
| API | `API_PUBLIC_URL` | The API's own address, at the start of every photo's address | `http://localhost:4000` |
| API | `TEST_DATABASE_URL` | Database of the end-to-end tests, created and migrated by them | `…/tunivibe_test` (see `.env.example`) |
| Web store | `NUXT_PUBLIC_API_BASE` | API address | `http://localhost:4000/api` |
| Dashboard | `VITE_API_BASE_URL` | API address | `http://localhost:4000/api` |
| Web store | `NUXT_PUBLIC_I18N_BASE_URL` | The store's own address, used in the links to each page's other-language version | `http://localhost:3000` |
| Dashboard | `VITE_STORE_URL` | The store's address, opened by "Voir la boutique"; required to build | `http://localhost:3000/fr/` |

On the server, the [addresses](#hosting) give these values:

| App | Variable | Live site | Dev site |
|-----|----------|-----------|----------|
| API | `CORS_ORIGINS` | `https://tuni-vibe.com,https://admin.tuni-vibe.com` | `https://dev.tuni-vibe.com,https://admin.dev.tuni-vibe.com` |
| API | `AUTH_JWT_SECRET` | its own random value | its own random value |
| API | `DASHBOARD_URL` | `https://admin.tuni-vibe.com` | `https://admin.dev.tuni-vibe.com` |
| API | `BREVO_API_KEY` | the Brevo key | the Brevo key |
| API | `EMAIL_FROM` | `TUNIVIBE <noreply@tuni-vibe.com>` | `TUNIVIBE <noreply@tuni-vibe.com>` |
| API | `PHOTOS_DIR` | `/data/photos` | `/data/photos` (its own folder on the server) |
| API | `API_PUBLIC_URL` | `https://api.tuni-vibe.com` | `https://api.dev.tuni-vibe.com` |
| Web store | `NUXT_PUBLIC_API_BASE` | `https://api.tuni-vibe.com/api` | `https://api.dev.tuni-vibe.com/api` |
| Dashboard | `VITE_API_BASE_URL` | `https://api.tuni-vibe.com/api` | `https://api.dev.tuni-vibe.com/api` |
| Web store | `NUXT_PUBLIC_I18N_BASE_URL` | `https://tuni-vibe.com` | `https://dev.tuni-vibe.com` |
| Dashboard | `VITE_STORE_URL` | `https://tuni-vibe.com/fr/` | `https://dev.tuni-vibe.com/fr/` |

## Database

- Schema: `apps/api/prisma/schema.prisma`. The tables so far are the team's (`TeamMember`, `TeamSession`, `PasswordLink`, `SignInThrottle`), the hoodies' (`Product`, `Colour`, `ProductColour`, `Variant`, `Photo`), the drops' (`Drop`), the bags' (`Bag`, `BagLine`), the orders' (`Order`, `OrderLine`, `OrderEvent`) and Réglages' (`StoreSettings`, `DeliveryArea`, `DeliveryCompany`).
- Migrations: `apps/api/prisma/migrations/` (created by `pnpm db:migrate`).
- The Prisma client is generated into `apps/api/src/generated/prisma/`. It is not committed; `pnpm install` regenerates it.
- The diagram of all tables, with their descriptions, is generated into [database.md](database.md) from the schema's `///` comments.
- See [modules/api-database.md](modules/api-database.md).

## Hosting

- **Domain:** `tuni-vibe.com`.
- **Server:** one Contabo Cloud VPS 4. The store, the dashboard, the API and the database all run on it ([D-014](decisions.md#d-014--hosting-on-a-contabo-vps)).
- **Addresses:** the live site runs the `production` branch; the dev site runs `develop`, hidden from search engines and behind a password.

  | App | Live site | Dev site |
  |-----|-----------|----------|
  | Web store | https://tuni-vibe.com (French at `/fr/`, English at `/en/`, [D-016](decisions.md#d-016--store-addresses-per-language-fr-and-en)) | https://dev.tuni-vibe.com |
  | Dashboard | https://admin.tuni-vibe.com | https://admin.dev.tuni-vibe.com |
  | API | https://api.tuni-vibe.com | https://api.dev.tuni-vibe.com |

- **How it runs** ([D-018](decisions.md#d-018--how-the-platform-runs-on-the-server)):

  ```mermaid
  flowchart LR
      browsers([Browsers]) --> caddy["Caddy<br/>HTTPS"]
      github([GitHub Actions]) -- "release" --> vps
      subgraph vps["Contabo VPS · Docker Compose"]
          caddy --> web["Store<br/>Nuxt server"]
          caddy --> dash["Dashboard<br/>plain files"]
          caddy --> api["API<br/>NestJS"]
          api --> db[("PostgreSQL")]
          api --> photos[("Photos folder")]
      end
      vps -- "Auto Backup, daily" --> backups[("Contabo backups")]
  ```

  - **Releases:** a merge into `develop` updates the dev site; a merge into `production` updates the live site.
  - **Backups:** the database is saved to a file several times a day, and Contabo's Auto Backup copies the whole server off it once a day, kept for 10 days.
  - **Emails:** sent through Brevo ([D-019](decisions.md#d-019--emails-are-sent-through-brevo)).
  - **Before going live** (from [team sign-in](features/team-sign-in.md)): the API must trust exactly one proxy hop (`trust proxy` = 1), so the sign-in throttle counts each visitor's own address; `NODE_ENV=production` so the cookies are `Secure`; Brevo's DNS records on `tuni-vibe.com`; the dev site's password must cover the dev store and dashboard, not the dev API; and the team commands (`nest build` first) need the API's dev dependencies, or a variant that runs `node dist/cli/team.js` directly.
  - **Before going live** (from [hoodies](features/hoodies.md)): `PHOTOS_DIR` is a folder outside the API's container, included in the backups, and not the same for the live and dev sites; Caddy must accept requests of at least 16 MB to the API, for the photos.
  - **Before going live** (from [drops](features/drops.md)): the server's clock must be kept right automatically (NTP), because drops come out by it.
  - **Before going live** (from [bag](features/bag.md)): trusting exactly one proxy hop (above) now matters for the bag too: without it every visitor shares one counter of 60 bag holds per 10 minutes, and the store stops taking pieces for everyone at once. Holds end by the clock as well (NTP, above).
  - **Before going live** (from [orders](features/orders.md)): trusting exactly one proxy hop (above) matters for placing orders too (30 tries per 10 minutes per address, and mobile carriers put many phones behind one address); Réglages has the shop's contact details and a price for every area that delivers.
  - **Before going live** (from [home](features/home.md#before-going-live)): the texts in [brackets] of the home page are written; the brand's own photos and film are added as the owner gives them (each section appears once its media is there); the preview's stand-ins are never committed.

## Not decided yet

These will become entries in [decisions.md](decisions.md) when we choose:

- How customers sign in (Phase 2), and what each team role may do (Phase 4); the team's sign-in is decided ([D-022](decisions.md#d-022--team-sign-in-uses-tokens-jwt))
- The Tunisian card payment provider, and the delivery courier (and whether we connect to its system or hand orders over by hand)

Already decided, with consequences for the build: Tunisia only, prices in dinars stored as whole millimes ([D-011](decisions.md#d-011--tunisia-only-at-launch)); store in French and English, opening in French ([vision](vision.md)), with hoodie texts in French only ([D-015](decisions.md#d-015--hoodie-texts-are-written-in-french-only)); hosted on a Contabo VPS at `tuni-vibe.com` ([D-014](decisions.md#d-014--hosting-on-a-contabo-vps)); store addresses `/fr/` and `/en/` ([D-016](decisions.md#d-016--store-addresses-per-language-fr-and-en)); the light version first ([D-017](decisions.md#d-017--the-light-version-is-the-default-look)); how the server runs, with photos on its disk ([D-018](decisions.md#d-018--how-the-platform-runs-on-the-server)); emails through Brevo ([D-019](decisions.md#d-019--emails-are-sent-through-brevo)); the dashboard in French only ([D-020](decisions.md#d-020--the-dashboard-is-in-french-only)); one shared look package, `@tunivibe/ui`, and `@nuxtjs/i18n` for the store ([D-021](decisions.md#d-021--how-the-look-and-the-languages-are-built)); the team signs in with tokens in cookies ([D-022](decisions.md#d-022--team-sign-in-uses-tokens-jwt)); data rules written once with Zod ([D-023](decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)); the burgundy and bone palette ([D-024](decisions.md#d-024--the-palette-is-burgundy-and-bone)); drops that come out by themselves, from the clock ([D-026](decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)).
