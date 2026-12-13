# Modules

> **Last updated:** 2026-12-13

One short page per code module: what it is responsible for, what it is not, and what to watch out for. A module is a NestJS module in the API, or an area of the store or the dashboard (for example "cart" or "product pages").

Details come from the code itself:

- **API endpoints:** the live API reference at http://localhost:4000/api/docs (when the API is running)
- **Database tables:** [database.md](../database.md), regenerated from the Prisma schema

To add a module: copy [_template.md](_template.md) to `<app>-<module>.md` (for example `api-orders.md`, `web-bag.md`, `dashboard-products.md`) and add a row below.

## API (`apps/api`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| [Core](api-core.md) | `src/main.ts`, `src/app.setup.ts`, `src/app.module.ts` | Starting the API and its app-wide HTTP settings |
| [Database](api-database.md) | `src/prisma/`, `prisma/` | The shared connection to PostgreSQL |
| [Health](api-health.md) | `src/health/` | Reporting whether the API and the database are up |
| [Team sign-in](api-auth.md) | `src/auth/`, `src/team/`, `src/cli/`, `src/admin/`, `src/config/` | Signing the team in and out, password links, the team commands, protecting `/api/admin` |
| [E-mail](api-email.md) | `src/email/` | Sending e-mails through Brevo, or printing them on a computer |
| [Hoodies](api-hoodies.md) | `src/products/`, `src/colours/` | Listing, saving and deleting hoodies; the shared colours |
| [Drops](api-drops.md) | `src/drops/`, `src/common/saving.ts` | What is on sale at a given moment; listing, saving and deleting drops |
| [Photos](api-photos.md) | `src/photos/` | Receiving, preparing and serving the photos |
| [Store](api-store.md) | `src/store/` | The store's public routes: the next drop, the home page, the shop and the hoodie page, held pieces counted as sold out |
| [Bag](api-bag.md) | `src/bag/` | The customer's bag: adding, quantities, holding pieces 15 minutes |
| [Orders](api-orders.md) | `src/orders/` | Placing an order from the bag; the team's orders, their moves, slips and export; the order e-mails |
| [Settings](api-settings.md) | `src/settings/` | Réglages: contact details, delivery areas and prices, delivery companies, return period |

## Web store (`apps/web`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| [Frame and languages](web-frame.md) | `app/layouts/`, `app/components/`, `i18n/`, `server/middleware/` | The header, phone menu and footer; the store in French and English |
| [Home page](web-home.md) | `app/pages/index.vue`, `app/components/home/`, `app/home/` | The home page, its sections, motion and brand media |
| [Hoodie page](web-hoodie.md) | `app/pages/hoodie/`, `app/components/hoodie/`, `app/utils/hoodie.ts` | The page of one hoodie: photos per colour, colour and size, "Ajouter au sac", the sections, "Tu aimeras aussi" |
| [Shop](web-shop.md) | `app/components/shop/`, `app/utils/shop.ts`, `app/components/HoodieCard.vue` | Nouveau drop, Homme and Femme: filters, sorting, "Afficher plus"; the shared hoodie card and its quick size buttons |
| [Bag](web-bag.md) | `app/stores/bag.ts`, `app/components/bag/`, `app/pages/sac.vue` | The bag's panel and page, the header's count, the hold's countdown |
| [Checkout](web-checkout.md) | `app/pages/commande/`, `app/components/checkout/`, `app/layouts/checkout.vue` | The checkout, paid on delivery, and the "order received" page |

## Dashboard (`apps/dashboard`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| [Frame](dashboard-frame.md) | `src/layout/`, `src/router/` | The side menu, the phone bars and the sections |
| [Sign-in](dashboard-sign-in.md) | `src/lib/api.ts`, `src/stores/session.ts`, `src/views/`, `src/layout/AuthLayout.vue` | The sign-in pages, the guard, calling the API |
| [Hoodies](dashboard-hoodies.md) | `src/views/hoodies/`, `src/lib/hoodie*.ts`, `src/components/` | The list, the page to add and edit a hoodie, the form parts |
| [Drops](dashboard-drops.md) | `src/views/drops/`, `src/lib/drop*.ts`, `useSavedForm.ts`, `src/components/SavedPage.vue` | The list, the page to prepare a drop, what the pages that save one thing share |
| [Orders](dashboard-orders.md) | `src/views/orders/`, `src/lib/orders.ts` | Commandes: the list, one order and its actions, the delivery slips, the export |
| [Settings](dashboard-settings.md) | `src/views/settings/`, `src/lib/settings*.ts` | Réglages |

## Shared packages (`packages/`)

| Module | Location | Responsible for |
|--------|----------|-----------------|
| [The look](ui.md) | `packages/ui/` | Colours, fonts, icons, logo and button, shared by both apps |
| [Data rules](schemas.md) | `packages/schemas/` | The Zod rules for valid data, shared by the API, the dashboard and the store |
