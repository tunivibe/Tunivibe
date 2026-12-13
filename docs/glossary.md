# Glossary

> **Status:** Draft. *Decided* terms come from the founder ([vision](vision.md), [decisions](decisions.md)). *Design* terms come from [the design](brand.md#the-design) and hold unless the owner changes them. *Proposed* terms are to confirm.
> **Last updated:** 2026-12-13

The words we use for the TUNIVIBE business, with one fixed meaning each. Use these exact words everywhere: in the docs, in the code (model and module names), and in the store and dashboard screens. If a new word comes up, add it here first.

## Platform

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **TUNIVIBE** | The Tunisian streetwear brand. Always written in capitals. It was first called 3AFSA (عفسة); that name is no longer used ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)). | | Decided |
| **Web store** | TUNIVIBE's own online shop, where customers buy hoodies. In French and English; it opens in French. | `apps/web` | Decided |
| **Dashboard** | The website where the TUNIVIBE team confirms orders, manages hoodies and stock, and answers customers. | `apps/dashboard` | Decided |
| **API** | The backend that the web store and the dashboard both talk to. | `apps/api` | Decided |

## People

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Customer** | A person who buys on the web store, with or without an account. | `Customer` | Design |
| **Guest** | A customer who orders without an account. Checking out never requires one. | a `Customer` without an account | Design |
| **Team member** | A member of the TUNIVIBE team who uses the dashboard. Replaces the word "admin". | `TeamMember` | Design |
| **Role** | What a team member may do in the dashboard: Owner, Orders only, Orders and products, or Everything. Which screens each role opens is still open. | `TeamMember.role` | Design |

## Hoodies and drops

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Hoodie** | The only kind of clothing TUNIVIBE sells at launch. Each hoodie is for men, for women, or for both ([D-025](decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock)). | `Product.audience` | Decided |
| **Line** | The text some hoodies carry: a lyric, a punchline or a quote. Not every hoodie has one. Called "phrase" in the dashboard. | `Product.line` | Decided |
| **Line source** | Where a line comes from: the song, the artist or the street. Shown under the line. | `Product.lineSource` | Design |
| **Drop** | A group of hoodies that come out together, by themselves, at a chosen day and hour ([D-026](decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)). Its status follows from its date and its hoodies: Sans date, Prévu, En attente (its time has passed with nothing online), En cours (the one the store shows) or Terminé. How many hoodies and pieces a drop has is still open. | `Drop` | Decided |
| **On sale** | What customers can buy at a given moment: a hoodie that is online and has no drop, or whose drop is out. One rule in the API says so, and everything uses it. | `onSale` | Decided |
| **Announcement** | What the store shows of a drop before it comes out: its name, its sentence and the time left. | `Drop.announced` | Decided |
| **Product** | One hoodie as shown in the store: its name, line (if it has one), photos, price, description, and who it is for. Its texts are in French only. It is Live, or a Draft hidden from customers. | `Product` | Design |
| **Variant** | One colour and one size of a product, with its own stock. | `Variant` | Design |
| **Colour** | A colour in the list shared by all hoodies, with its French and English names. Each colour of a hoodie has its own photos. | `Colour`, `ProductColour` | Decided |
| **SKU** | The unique code of a variant. Not used for now. | | Proposed |
| **Stock** | How many pieces of a variant are left to sell; a piece already ordered no longer counts, even if it is still on the shelf. At 0 the size is sold out; a product is sold out when all its variants are at 0. | `Variant.stock` | Design |
| **Low stock** | A size with few pieces left, shown in the warning colour in the dashboard ([D-032](decisions.md#d-032--the-palette-is-mediterranean-crimson-on-bone)). 3 pieces or fewer. | | Design |

## Orders and payment

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Bag** | The pieces a customer has picked but not ordered yet. Replaces the word "cart". | `Bag`, `BagLine` | Design |
| **Hold** | The pieces in a bag kept for their customer for 15 minutes (30 at most from the first hold): nobody else can take them meanwhile, and they show as sold out to others. The store says "Réservé pour toi". | `heldUntil`, `holds.ts` | Decided ([D-030](decisions.md#d-030--the-pieces-in-a-bag-are-held-15-minutes)) |
| **Order** | What a customer buys in one checkout: the variants, quantities and prices, the delivery address, and how they pay. Each order has a number and a [status](#order-statuses). It keeps its own copy of each piece and of the delivery as they were when ordered. | `Order`, `OrderLine` | Decided ([D-031](decisions.md#d-031--the-first-order-pieces-leave-the-stock-when-ordered-the-team-decides)) |
| **Order number** | What customers and the team say to name an order: "TV-" and a number counting from 1001 (TV-1001, TV-1002…). | `Order.number`, `orderLabel` | Decided |
| **Suivi** | An order's history in the dashboard: each step, each unanswered call, correction and e-mail, with when and who. | `OrderEvent` | Decided |
| **Price** | What a variant costs, in Tunisian dinars (TND). Stored as whole millimes: 1 TND = 1,000 millimes, so `25.500 TND` is `25500`. | integer, millimes | Decided (TND), Proposed (storage) |
| **Cash on delivery** | The customer pays in cash when the parcel arrives. Called "Pay on delivery" in the store. | | Decided |
| **Card payment** | The customer pays online with a bank card. | | Decided |
| **Order confirmation** | A team member calls the customer, then confirms the order before it is prepared. Only orders paid on delivery need it; orders paid by card go straight to Being prepared. An unanswered call is noted ("Pas de réponse"); the team decides when to cancel. | `confirm`, `no-answer` | Decided |
| **Refused parcel** | A parcel the customer does not accept at the door. Counted for each customer, so the team can call people who often refuse before confirming. | | Design |
| **Delivery company** | The courier that carries a parcel. Picked for each order in the dashboard ("Expédier"); its tracking number is typed in by hand at handover. Set in Réglages, with an optional tracking link. Which companies we use is still open. | `DeliveryCompany` | Decided |
| **Delivery area** | A group of governorates with its own delivery time and price, set in Réglages. An area without a price can't be ordered to yet. Delivery can be free from a chosen order amount. | `DeliveryArea` | Decided |
| **Delivery slip** | The page printed for each parcel: the shop's contact details, the recipient, the pieces and the amount the courier collects ("Bon de livraison"). | `OrderSlip` | Decided |
| **Réglages** | The dashboard's settings: the shop's contact details, the delivery areas and companies, the return period. | `StoreSettings` | Decided |
| **Discount code** | A code typed at checkout: a percentage off, an amount off in TND, or free delivery. It has a number of uses and start and end dates. | `DiscountCode` | Design |

### Order statuses

| Status | Meaning | What the customer sees |
|--------|---------|------------------------|
| **To confirm** | Paid on delivery and waiting for a team member to call the customer | Order received |
| **Being prepared** | Confirmed, or paid by card, and being packed | Being prepared |
| **On its way** | Handed to the delivery company | On its way |
| **Delivered** | The customer has the parcel | Delivered |
| **Returned** | The parcel came back undelivered (refused or not collected); its pieces go back in stock | no e-mail |
| **Cancelled** | The team cancelled the order, to confirm or being prepared; its pieces go back in stock | An e-mail |

## Reviews, messages and pages

| Term | Meaning | In the code | Status |
|------|---------|-------------|--------|
| **Review** | A rating from 1 to 5 stars and a text about a hoodie, with the writer's first name, and optionally the size bought, how it fits and photos. Anyone can write one; it shows only after a team member approves it. | `Review` | Design |
| **Message** | What a customer sends through the store's contact form. A team member answers it by email from the dashboard. | `Message` | Design |
| **Page** | A content page of the store (home, Our story, help, terms, privacy) that the team edits in the dashboard, in French and English, as a draft before publishing it. | `Page` | Design |

## To decide

- **Collection:** the design groups hoodies only by drop and by men or women. Do we need collections too?
- **Line in the code:** the design treats a line as part of a hoodie, with its source. Can several hoodies share one line?
- **Returned or refused:** does a refused parcel also become Returned, or is it a status of its own?
