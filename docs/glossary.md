# Glossary

> **Status:** Draft. Terms marked *Proposed* are to confirm; *Decided* terms come from the founder's [vision](vision.md).
> **Last updated:** 2026-12-06

The words we use for the TUNIVIBE business, with one fixed meaning each. Use these exact words everywhere: in the docs, in the code (model and module names), and in the store and dashboard screens. If a new word comes up, add it here first.

## Platform

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **TUNIVIBE** | The Tunisian streetwear brand. Always written in capitals. It was first called 3AFSA (عفسة); that name is no longer used ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)). | | Decided |
| **Web store** | TUNIVIBE's own online shop, where customers buy hoodies. In French and English. | `apps/web` | Decided |
| **Dashboard** | The website where the TUNIVIBE team confirms orders, manages hoodies and stock, and answers customers. | `apps/dashboard` | Decided |
| **API** | The backend that the web store and the dashboard both talk to. | `apps/api` | Decided |

## People

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Customer** | A person who shops on the web store. | `Customer` | Proposed |
| **Admin** | A member of the TUNIVIBE team who uses the dashboard. | `Admin` | Proposed |

## Hoodies and drops

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Hoodie** | The only kind of clothing TUNIVIBE sells at launch, for men and women. | | Decided |
| **Line** | The text a hoodie carries: a lyric, a punchline or a quote. | to decide | Decided (term) |
| **Drop** | A release of new hoodies. What exactly it includes (date, number of designs, limited pieces) is still open. | `Drop` | Decided (term) |
| **Product** | One hoodie design as shown in the store: its line, name, photos and price. | `Product` | Proposed |
| **Variant** | One version of a product a customer can buy: a size and a colour (and maybe a men's or women's cut). | `Variant` | Proposed |
| **SKU** | The unique code of a variant, used to count stock. | `Variant.sku` | Proposed |
| **Stock** | How many units of a variant are available to sell. | `Variant.stock` | Proposed |

## Orders and payment

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Cart** | The variants a customer has picked but not ordered yet. | `Cart` | Proposed |
| **Order** | What a customer buys in one checkout: the variants, quantities and prices, the delivery address, and how they pay. | `Order` | Proposed |
| **Price** | What a variant costs, in Tunisian dinars (TND). Stored as whole millimes: 1 TND = 1,000 millimes, so `25.500 TND` is `25500`. | integer, millimes | Decided (TND), Proposed (storage) |
| **Cash on delivery** | The customer pays in cash when the order arrives. | | Decided |
| **Card payment** | The customer pays online with a bank card. | | Decided |
| **Order confirmation** | An admin checks a new order before it is prepared and shipped. What the check involves is still open. | | Decided (term) |

## To decide

- **Collection:** do we need collections as well as drops, or is a drop enough to group hoodies?
- **Men / women:** a different cut of the same hoodie (a variant), or a different hoodie (a product)?
- **Line in the code:** is a line part of a product, or its own thing that several hoodies can share?
