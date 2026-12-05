# Modules

> **Last updated:** 2026-12-05

One short page per code module: what it is responsible for, what it is not, and what to watch out for. A module is a NestJS module in the API, or an area of the store or the dashboard (for example "cart" or "product pages").

Details come from the code itself:

- **API endpoints:** the live API reference at http://localhost:4000/api/docs (when the API is running)
- **Database tables:** [database.md](../database.md), regenerated from the Prisma schema

To add a module: copy [_template.md](_template.md) to `<app>-<module>.md` (for example `api-orders.md`, `web-cart.md`, `dashboard-products.md`) and add a row below.

## API (`apps/api`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| [Core](api-core.md) | `src/main.ts`, `src/app.setup.ts`, `src/app.module.ts` | Starting the API and its app-wide HTTP settings |
| [Database](api-database.md) | `src/prisma/`, `prisma/` | The shared connection to PostgreSQL |
| [Health](api-health.md) | `src/health/` | Reporting whether the API and the database are up |

## Web store (`apps/web`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| Home page *(placeholder)* | `app/pages/index.vue` | Shows the API status until the real store is designed |

## Dashboard (`apps/dashboard`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| Home page *(placeholder)* | `src/views/HomeView.vue`, `src/lib/api.ts` | Shows the API status until the real dashboard is designed |
