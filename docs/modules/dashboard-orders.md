# Dashboard: Orders

> **Location:** `src/views/orders/`, `src/lib/orders.ts`, `src/components/OrderStatus.vue` · **Features:** [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

Commandes, `/commandes`: the tabs with their counts, the search, the period, the pages, ticking orders to confirm several or print their slips, and "Exporter". One order, `/commandes/:number` (for example `/commandes/TV-1001`): its pieces and totals, the customer and how many of their parcels came back, the delivery, the history ("Suivi"), the team's note, and the actions its status allows. The delivery slips, `/commandes/bons?numeros=TV-1001,TV-1002`, which open the browser's print.

## Not responsible for

- Which actions a status allows (`actionsOf`) and the moves' rules: the [data rules](schemas.md) and the [API](api-orders.md).
- The delivery companies offered at "Expédier": [Réglages](dashboard-settings.md) (read through `GET /api/admin/settings`).
- The side menu and the phone bars: the [frame](dashboard-frame.md).

## Depends on

[Sign-in](dashboard-sign-in.md) (`api`, the guard), the `/api/admin/orders` and `/api/admin/settings` routes, `ConfirmDialog` (with its optional `cancel` label: "Garder la commande").

## Watch out for

- **The list's address is in French** (`?statut=toutes|a-confirmer|…`, `periode=aujourdhui|7j|30j`, `q`, `page`), "À confirmer" being the default with no `statut`; the API's query carries only what isn't its default.
- **Every action sends the status it was shown;** a 409 `changed` reloads the order with "Cette commande a changé. Recharge-la.". "Confirmer les N" names the orders it couldn't confirm.
- **"Corriger" checks the fields before sending** (`correctOrderSchema`) and shows a field the API refuses on that field; the history says what changed ("Coordonnées corrigées : téléphone 22 345 678 → 98 765 432").
- **"Renvoyer"** stands beside the last failure of an e-mail that still fits the order (`emailsOf`), and in the customer's card after their e-mail address was corrected ("Renvoyer l'e-mail : réception"), until that e-mail goes again.
- **The export puts back the file's UTF-8 mark,** which reading the answer as text drops (French Excel needs it for accents).
- **On a phone** the list becomes cards, ticking, the selection bar and "Exporter" are hidden, and the order page has a bar at the bottom: "Appeler" and its main action ("Confirmer la commande" or "Marquer livrée"). The order's pieces stack (photo, words, price) whenever their card is narrow, a phone or beside the customer at 1024 (a size container on the list).
- **The slips page** prints once its slips are drawn; "Imprimer" prints again.
