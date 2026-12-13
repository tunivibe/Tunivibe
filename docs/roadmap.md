# Roadmap

> **Status:** Phases 1 to 4 planned on 2026-12-06, from the [vision](vision.md) and [the design](brand.md#the-design).
> **Last updated:** 2026-12-12

This is the list of **every feature**, grouped by phase, and the **only place** where a feature's status is written. Each feature gets its file in [features/](features/README.md) when we design it.

Each phase ends with a release on tuni-vibe.com. Inside a phase, each feature is built through all three apps (API, dashboard, store), so every step ends with something to click through.

## Statuses

| Status | Meaning |
|--------|---------|
| `Idea` | Proposed; its file has the Idea part |
| `Planned` | We decided to build it, in this phase |
| `Designed` | Its file has the Design part, approved |
| `In progress` | Being built |
| `Done` | Shipped; its file has the Shipped part |
| `Dropped` | We decided not to build it (keep the file, say why) |

## Phase 0 · Foundation

**Goal:** a working development environment for the store, the dashboard and the API.
**Status:** Done (2026-12-05)

- One repository for all apps (pnpm workspaces + Turborepo)
- Web store: Nuxt · Dashboard: Vue 3 + Vite · API: NestJS + Prisma · PostgreSQL in Docker
- Health check that proves all three apps reach the database
- Live API reference (`/api/docs`) and generated database diagram ([database.md](database.md))
- This documentation folder

## Phase 1 · First sale

**Goal:** a customer orders a hoodie on tuni-vibe.com and pays on delivery; the team confirms the order and ships it.

Pay on delivery needs no payment provider, so this phase doesn't wait for card payment. The help, story and legal texts live in the code, in French and English, until Phase 4 makes them editable.

| Feature | Used by | Status |
|---------|---------|--------|
| [Groundwork: the light look (colours, fonts, icons), French and English (`/fr/`, `/en/`)](features/groundwork.md) | Customer, team | Done |
| [Team sign-in, with password links by e-mail](features/team-sign-in.md) | Team | Done |
| [Hoodies: add and edit, photos, line, colours and sizes with stock](features/hoodies.md) | Team | Done |
| [Drops: prepare a group of hoodies that comes out by itself on time](features/drops.md) | Team | Done |
| [Home page: the current drop, the next one announced in a band, the lines, the film](features/home.md) | Customer | Done |
| [Shop: Nouveau drop, Homme and Femme, with filters and sorting](features/shop.md) | Customer | Done |
| [Hoodie page](features/hoodie-page.md) | Customer | Done |
| [Bag, with pieces held 15 minutes](features/bag.md) | Customer | Done |
| [Checkout without an account, pay on delivery](features/orders.md) | Customer | Designed |
| [Order emails: confirmation to the customer, new order to the team](features/orders.md#the-e-mails) | Customer, team | Designed |
| [Orders: confirm, cancel, move through the statuses, delivery company and tracking number](features/orders.md#the-team-commandes) | Team | Designed |
| [Settings: delivery areas, times and prices, contact details](features/orders.md#the-owner-réglages) | Team | Designed |
| Help pages, Our story, terms of sale, privacy, page not found | Customer | Planned |
| Going live: the server, HTTPS, backups, releases, the dev site | Team | Planned |

## Phase 2 · Customers

**Goal:** customers can follow their orders, and the team can answer them.

| Feature | Used by | Status |
|---------|---------|--------|
| Customer accounts: create, sign in, reset the password, my details, my addresses | Customer | Planned |
| My orders: follow an order | Customer | Planned |
| Contact form, and messages answered from the dashboard | Customer, team | Planned |
| Customers list, with refused parcels | Team | Planned |
| Dashboard overview: what to do today, sales | Team | Planned |

## Phase 3 · Card and promotions

**Goal:** customers can pay by card, and the team can run promotions.

| Feature | Used by | Status |
|---------|---------|--------|
| Card payment, through a Tunisian provider | Customer | Planned |
| Discount codes | Customer, team | Planned |

## Phase 4 · Content and community

**Goal:** the store grows, and the team runs it without a developer.

| Feature | Used by | Status |
|---------|---------|--------|
| Reviews, shown after approval | Customer, team | Planned |
| Search | Customer | Planned |
| Editing the store's pages from the dashboard (French and English, drafts) | Team | Planned |
| Newsletter sign-up | Customer | Planned |
| Instagram row on the home page | Customer | Planned |
| Drop film on the home page | Customer | Planned |
| Team members and roles | Team | Planned |
| Dark version | Customer | Planned |

## Ideas not scheduled yet

Features we want to keep in mind but have not put in a phase.

| Feature | Used by | Status |
|---------|---------|--------|
| | | |
