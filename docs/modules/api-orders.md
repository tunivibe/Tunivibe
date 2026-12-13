# API: Orders

> **Location:** `apps/api/src/orders/` · **Features:** [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

Turning a bag into an order paid on delivery (`POST /api/store/orders`, `checkout.service.ts`), and the team's orders under `/api/admin/orders`: the list with its tabs, counts, search and period (`GET`), the export (`GET export`, a CSV), the delivery slips (`GET slips?numbers=`), one order (`GET :number`), its moves (`POST :number/confirm`, `no-answer`, `cancel`, `ship`, `deliver`, `return`), "Corriger" (`PUT :number/details`), the note (`PUT :number/note`) and sending an e-mail again (`POST :number/emails/:email`). The order e-mails, to the customer in their language and to the team (`order-emails.ts`, sent by `order-mailer.ts`).

## Not responsible for

- Holding pieces and reading the bag: [Bag](api-bag.md). The checkout takes the bag's lock and its sizes' locks in the same order holding does (`lockVariants`), then empties the bag.
- What is on sale: [Drops](api-drops.md) (`onSale(now)`).
- The delivery areas, prices and companies, and the shop's contact details: [Settings](api-settings.md).
- Sending through Brevo: [E-mail](api-email.md).
- The order's rules, statuses, moves and types: [data rules](schemas.md) (`order.ts`, `ORDER_LIMITS`, `actionsOf`).
- Drawing the checkout and the team's pages: the [store](web-checkout.md) and the [dashboard](dashboard-orders.md).

## Depends on

[Database](api-database.md) (the `Order`, `OrderLine` and `OrderEvent` tables, [database.md](../database.md)), [Bag](api-bag.md), [Settings](api-settings.md), [Drops](api-drops.md), [Photos](api-photos.md) (the lines' photos), [E-mail](api-email.md), [team sign-in](api-auth.md) (`TeamMemberGuard`, `SignedInMember()`), `@nestjs/throttler`, and `DASHBOARD_URL` for the link in the team's e-mail.

## Watch out for

- **Placing an order is one transaction:** it locks the bag (`SELECT … FOR UPDATE`), then its sizes in id order, checks each line is still on sale and free (stock less the pieces held in other bags), works out the delivery from Réglages, and refuses unless the total sent is the total it finds. Only then does it take the pieces off the stock, write the order with a copy of each line (name, line, colour, size, price) and of the delivery (area, days, price), and delete the bag's lines. Keep any new step inside it.
- **The key makes a second try safe:** the store draws a key (a UUID) per checkout and sends it again on every try. A key already used answers its order instead of placing another, whether found before the transaction, inside it (another try waited on the bag's lock) or by the unique index (two tries at once).
- **Refusals are 409 with `reason`:** `bagChanged` (with the bag as the panel shows it), `totalChanged` (with the new subtotal, delivery and total), `noDelivery`. 400 for a field, 404 for an unknown bag, 429 beyond 30 tries in 10 minutes per connection (`OrderThrottlerGuard`; the store says so). Behind the live site's proxy it counts each visitor only once the API trusts one proxy hop (see [architecture](../architecture.md#hosting)).
- **The checkout's e-mails go out after the answer** (`OrderMailer.later`): a slow Brevo never keeps the customer waiting. They never throw; one that fails is noted in the order's history (`emailFailed`) and the team can send it again; the order stands. The API stops only once they are out (`onModuleDestroy`), and the tests wait for them with `settled()`. The moves' e-mails are still sent before the team's answer.
- **Only an e-mail that still fits the order can go again** (`emailsOf`: received and team while to confirm, confirmed while being prepared, shipped while on its way, cancelled once cancelled); any other is a 409 `changed`, so a cancelled order never gets "Ta commande est confirmée".
- **Every move names the status it starts from** (`{ from }`), and is written with a `WHERE status = from`: if the order moved meanwhile (two team members), it is a 409 `changed` ("Cette commande a changé. Recharge-la."). Cancelling and returning put the pieces back on their sizes; a size deleted since keeps nothing (`variantId` is emptied when a size goes, and orders in progress forbid deleting one, see [Hoodies](api-hoodies.md)).
- **"Corriger" never changes a price:** only the contact details and the address. A new governorate whose area has another delivery price, or none, is refused (409 `deliveryPrice`, with its message); only the fields that changed go in the history, with before and after.
- **The order number** is `TV-` and a sequence that starts at 1001 (`orderLabel`, `parseOrderLabel`); the tests reset it with the database.
- **The export** is French Excel's CSV: a UTF-8 mark, `;` between fields, `\r\n` between rows, fields quoted when they hold `;`, quotes or line breaks. A text that would start a formula (`=`, `+`, `-`, `@`, a tab or a return, after spaces, or their full-width forms) gets a `'` first, so a customer's name can't run in the team's Excel. It follows the list's filters, without pages.
- **The slips** take 50 numbers at most (`ORDER_LIMITS.slipsAtOnce`) and carry the shop's contact details, the address and the amount to collect, never the customer's e-mail.
- **The checkout is never cached** (`Cache-Control: no-store`), as the store's other routes; `now` is read once per request.
