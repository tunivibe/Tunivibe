# Web: Checkout

> **Location:** `apps/web/app/pages/commande/`, `app/components/checkout/`, `app/layouts/checkout.vue`, `app/composables/useCheckoutForm.ts`, `useDelivery.ts` · **Features:** [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

The checkout, `/fr/commande` (`/en/checkout`): the contact and delivery fields, the governorate's delivery, "Paiement à la livraison", the order summary with its countdown, "Passer la commande" and the refusals. The "order received" page, `/fr/commande/merci` (`/en/checkout/thanks`). The checkout's own frame (`layouts/checkout.vue`): "Retour au sac", the logo and a short footer, with no drop band and no menu.

## Not responsible for

- The bag, its hold and its countdown: the [bag](web-bag.md) store (`stores/bag.ts`), which also sends the order (`placeOrder`) and empties the bag it shows afterwards.
- Checking the order and placing it: the [API](api-orders.md).
- The fields' rules (`checkoutSchema`, `checkoutProblems`, `normalizePhone`, `GOVERNORATES`) and the delivery's sum (`deliveryCost`): the [data rules](schemas.md), so the store and the API agree.

## Depends on

[Bag](web-bag.md), `GET /api/store/delivery` ([Settings](api-settings.md)), `POST /api/store/orders` ([Orders](api-orders.md)), [frame and languages](web-frame.md) (the pages' names in `nuxt.config.ts`, the texts' `checkout` and `orderReceived` sections).

## Watch out for

- **Only the browser talks to the API here:** the server renders the page's frame and asks nothing of the bag, the delivery or an order (`test/e2e/checkout.test.ts` checks it). Opening the checkout holds the bag again when its hold ended, as opening the bag does.
- **The fields keep what was typed** in the tab's session storage (`tunivibe-checkout`) if the page reloads, never in the address; it is cleared once the order is placed.
- **One key per checkout,** sent again on every try: a try that got no answer ("La boutique ne répond pas") can be sent again without placing two orders.
- **The errors box counts the fields to fix** and takes the focus; each field says its own problem. A governorate with no priced area is caught before sending ("On ne livre pas encore dans ce gouvernorat."). A 409 shows its refusal: the bag that changed (its lines redrawn), the new total (the bag and the delivery read again), or no delivery.
- **A piece no longer available or on sale blocks the order** (the shop refuses the whole bag): nothing is sent, and the page says "Retire de ton sac les pièces plus disponibles pour passer ta commande." with "Modifier le sac".
- **The delivery is asked by the browser with the bag's patience** (10 seconds, `send`). One that didn't load is never read as "On ne livre pas": the delivery says "La boutique ne répond pas", the summary "—", and "Passer la commande" asks for it again.
- **The "order received" page** reads the order the checkout kept in the tab (`tunivibe-order`); without it (another tab, storage refused) it shows the number from the address only. "Nous contacter à propos de cette commande" writes to the shop's contact e-mail, and shows only when one is set.
- **Below 1024px** (phones and tablets) the summary folds under "Voir ta commande" at the top, its words on the page's edges; from 1024px it is always open beside the form. One width for both, so the open summary never sits above the form and slides over it.
