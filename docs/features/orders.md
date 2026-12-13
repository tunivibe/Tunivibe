# The first order: checkout, order e-mails, orders and settings

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-13

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done. It covers four rows of the roadmap, designed together because none of them works alone: the checkout, the order e-mails, the orders in the dashboard and the settings.

---

## 1. Idea

### Summary

A customer turns their bag into an order without an account and pays on delivery. The team sees the order in the dashboard, calls the customer, confirms it, ships it with a delivery company and a tracking number, and marks it delivered or returned. The customer gets an e-mail at each step and the team gets one for each new order. The dashboard's settings hold the shop's contact details, the delivery areas, times and prices, the delivery companies and the return period. All of it as in the design's screens: `Checkout-light`, `Checkout-phone-light`, `Checkout-errors-light`, `Order-confirmed-light`, `Admin-orders-light`, `Admin-orders-phone-light`, `Admin-orders-empty-light`, `Admin-order-light`, `Admin-order-phone-light` and `Admin-settings-light`.

### Why

It is Phase 1's goal: a customer orders a hoodie on tuni-vibe.com and pays on delivery; the team confirms the order and ships it ([roadmap](../roadmap.md)). Pay on delivery needs no payment provider, so the first sale doesn't wait for card payment. The call before preparing a parcel is how a brand selling on delivery in Tunisia avoids sending parcels that will be refused ([vision](../vision.md)).

### Who uses it

- **Customers**, mostly on a phone, often on drop day, right after their bag.
- **The team**, in the dashboard, on a computer or a phone: calling customers, packing, handing parcels to the delivery company.
- **The owner**, setting delivery prices and contact details.

### User stories

- As a *customer*, I want to order the pieces in my bag without creating an account, and pay when the parcel arrives.
- As a *customer*, I want to see the delivery price and time for my governorate, and the total, before I order.
- As a *customer*, I want an e-mail when my order is received, confirmed, on its way (with the tracking number) or cancelled.
- As a *team member*, I want to see the orders to confirm, with the customer's phone number to call and how many parcels they refused before.
- As a *team member*, I want to note a call nobody answered, and cancel an order when I judge it right.
- As a *team member*, I want to correct a customer's phone number or address during the call.
- As a *team member*, I want to print the delivery slips of the parcels I pack, confirm several orders at once, and export the orders to a spreadsheet.
- As a *team member*, I want to record the delivery company and tracking number when I hand over a parcel, then mark it delivered or returned.
- As a *team member*, I want the stock on a hoodie's page to still match a count of the shelf once orders exist.
- As the *owner*, I want to set the contact details, delivery areas, times and prices, the delivery companies and the return period without asking a developer.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The checkout page as in the design (`/fr/commande`, `/en/checkout`), opened by "Commander" in the bag, and the "order received" page after it.
  - Placing an order: the bag's pieces become the order's and leave the stock, in one step that can't sell the last piece twice.
  - Four e-mails to the customer in their language, and one to the team.
  - The orders in the dashboard ("Commandes"): the list and the order's page as in the design, with the delivery slips, confirming several orders and the export, in French as the whole dashboard ([D-020](../decisions.md#d-020--the-dashboard-is-in-french-only)).
  - The dashboard's settings ("Réglages") as in the design: shop details, delivery, returns, payment.
  - What earlier features left for the orders: a hoodie somebody ordered can't be deleted, only switched to "Brouillon" ([hoodies.md](hoodies.md#data)); the hoodie's page shows the pieces ordered but not sent yet next to each stock number ("+ 3 à envoyer", [hoodies.md](hoodies.md#stock)); the drops list's "pièces vendues" column ([drops.md](drops.md)).
- **Not in this feature:**
  - Card payment (Phase 3), discount codes (Phase 3): the design's checkout, order page and settings show both; they are left out until their features. The orders list's "payment" filter comes with card payment.
  - Customer accounts, following an order online, saved addresses (Phase 2): the checkout's "Sign in if you have one" and the order page's "View customer" come with them.
  - The dashboard's "Overview" page, the customers list, the team part of Réglages and its roles: their own features. Everyone on the team can do everything *(my call)*.
  - Returns after a delivery (a customer sending back a delivered hoodie, exchanges, refunds): still open in the [vision](../vision.md); "Retournée" here means a parcel that came back undelivered. Réglages keeps the return period for the help pages.
  - The help and legal pages, and showing the contact details in the store's footer: the next piece. The checkout links to the terms of sale already; the link works once that page exists, before going live.
- **It would be a failure if:** two customers ordered the same last piece; an order's total differed from the total the customer saw; a customer was charged a price or a delivery fee they never saw; editing a hoodie or the delivery prices changed a past order; the stock didn't follow orders, cancellations and returns; an e-mail failed without the team seeing it; one person or a bot could fill the dashboard with orders.

### Approaches

Choices made with the owner on 2026-12-13:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| How to build the rest of Phase 1 | All six features in one go; two pieces; one at a time | **Two pieces:** the first order (these four features, designed together), then the store's pages. A whole order works as early as possible, and the pages, which mostly wait on the owner's texts, don't make it bigger. |
| A customer who doesn't answer the call | The team decides, noting each unanswered call; or cancelled by itself after a set time | **The team decides:** simple, and the team stays in control at launch volumes. The pieces of an order waiting to be confirmed stay out of stock until the team confirms or cancels it. |
| The rest of the first order | As proposed: the calls below | **Approved as proposed** ("Looks right"). |
| Changing an order at the call | Correct the contact details and the address, the price unchanged; also remove pieces, the total recalculated; or nothing, cancel and order again | **Correct the details, the price unchanged:** a moved customer or a mistyped number is fixed during the call. To change the pieces, the team cancels and the customer orders again. |
| The design's other order tools: delivery slips, confirming several orders, export | Later; delivery slips only; all three | **All three now:** printing the delivery slips (one order or several), ticking several orders to confirm them together, and exporting the orders listed. |

How it is built *(my calls)*:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| When pieces leave the stock | When the order is placed; or when the team confirms it | **When it is placed:** the glossary's stock already means "pieces left to sell"; a piece ordered must not be sold again while the team calls. Cancelling or a returned parcel puts it back. |
| What an order remembers | A copy of each piece as bought (name, line, colour, size, price) and of the delivery; or links to the hoodie and today's settings | **A copy:** editing a hoodie or a delivery price never changes a past order. The link to the size stays, for the stock. |
| Sending the e-mails | Right after the step, a failure noted on the order with "Renvoyer"; or a queue retried in the background | **Right after, failures noted:** the API has no task runner; a failed e-mail shows on the order's page, where the team can send it again. The order never depends on the e-mail. |
| Which delivery price a customer pays | The customer picks an area; or each governorate belongs to an area | **Each governorate belongs to an area:** the design's delivery table has an area, a time and a price; Réglages adds each area's governorates, so a customer can't pick a cheaper area than theirs. One area, "Toute la Tunisie", covers every governorate to start. |
| How a delivery time is written | Free text, as in the design's table; or a number of days, from and to | **Days, from and to:** the store says it in French and in English ("2 à 4 jours ouvrés", "2 to 4 working days") from one setting. |
| A double press on "Passer la commande", or an answer lost | Nothing special; or a key drawn by the store for each try of an order | **A key:** the same key always answers the same order, so a customer never orders twice by pressing again (as the hoodie page's saves, [hoodies.md](hoodies.md)). |
| The total the customer saw | Trust the server's total; or the store sends the total it showed, and a different total is refused | **Send it:** a price or a delivery fee that changed while the customer filled in the page is shown to them before they order (loi 2000-83, art. 27: the customer sees the full summary before confirming). |
| Limiting orders | Per connection, every try counted; or placed orders counted in the database | **Every try, per connection, 30 in 10 minutes:** the existing limiter, as the bag's; generous enough for many phones behind one mobile network's address on drop day. Fake orders are what the team's call catches. |
| A colour or size removed from a hoodie with orders | Allowed; or refused while an order in progress has it | **Refused while an order is in progress** (À confirmer, En préparation, En route): cancelling or a return must find the size to put its pieces back. Once its orders are finished, it can go. |

### How it works

#### The customer

1. **"Commander"** in the bag (the panel or `/fr/sac`) opens the checkout, `/fr/commande` (`/en/checkout`). Opening it holds the bag again when its hold has ended, as opening the bag does ([bag.md](bag.md)). An empty bag shows "Ton sac est vide." with a link to the new drop.
2. **The checkout page**, laid out as the design: on a computer, the form on the left and "Ta commande" on the right; on a phone (`Checkout-phone-light`), "Voir ta commande · [total]" folded at the top, the form below.
   - **Contact:** e-mail address (for the confirmation) and phone number (for the delivery; the team calls it to confirm).
   - **Delivery address:** first name, last name, address (street and number, building, floor), city, governorate (the 24 governorates), postal code (optional).
   - **Delivery:** once a governorate is chosen, the one option of its area: its name, its time and its price, or "Offerte" when the subtotal reaches the free delivery amount. Before that: "Choisis ton gouvernorat pour voir la livraison."
   - **Payment:** "Paiement à la livraison", the only choice, already chosen.
   - **"Passer la commande"**, and under it "En passant ta commande, tu acceptes nos Conditions générales de vente." (a link to the terms of sale).
   - **"Ta commande":** the bag's lines (photo, name, "Noir, taille M, quantité 1", price), the hold's countdown ("Réservé pour toi encore 12:34"), subtotal, delivery, total, "Modifier le sac" (opens the bag).
   - **Missing or wrong fields** (`Checkout-errors-light`): nothing is sent; a box at the top says "Ta commande n'a pas été passée." and how many fields to fix; each field says what's wrong; the focus goes to the box.
   - The fields keep what the customer typed if the page reloads (the browser's session storage), never in the address bar.
3. **Placing the order:** the store sends the form, the total it shows and a key drawn for this try. The API checks every piece again (on sale, enough pieces free), takes them out of stock, empties the bag and saves the order, in one step. Then it sends the e-mails.
4. **The "order received" page** (`Order-confirmed-light`), `/fr/commande/merci?commande=TV-1001` (`/en/checkout/thanks?order=TV-1001`): "Commande reçue", "Merci, [prénom]. Ton numéro de commande est TV-1001. On a envoyé le détail à [e-mail].", "Et maintenant ?" (we call to confirm, then prepare the parcel; the delivery time; "Tu paies [total] à la livraison."), "Continuer mes achats", "Nous contacter à propos de cette commande" (the contact e-mail from Réglages), and the order: its lines, subtotal, delivery, total, "Livrée à" and the payment. The page shows what the browser kept from the order it just placed (session storage); opened anywhere else, it shows the number and "Et maintenant ?" only, never the customer's details.
5. **When something changed** (a piece no longer available or no longer on sale, a price, the delivery fee): nothing is ordered; the page shows the summary again with the change and a message at the top, and the customer presses again.

#### The e-mails

Sent from the API right after the step that causes them, as the team's e-mails are ([api-email](../modules/api-email.md)): HTML and text, the brand's plain layout, in the order's language for the customer, answered to the contact e-mail of Réglages.

| E-mail | To | When | What it says |
|--------|----|------|--------------|
| Order received | Customer | The order is placed | The number; "we'll call you to confirm"; the pieces, delivery, total, address, payment on delivery; how to reach the shop |
| Order confirmed | Customer | The team confirms | The sale is concluded (loi 2000-83, art. 28); the delivery time |
| On its way | Customer | The team records the delivery company and the tracking number | The company, the number, and a tracking link when the company has one |
| Cancelled | Customer | The team cancels | The order is cancelled; how to reach the shop if it is a mistake |
| New order | Team | The order is placed | The number, total, customer, phone, city, pieces, and a link to the order's page in the dashboard |

- **A failure never undoes the step:** the order's history notes "E-mail non envoyé" with which one; the order's page shows it with "Renvoyer". A resend that works is noted too.
- **The team's e-mail** goes to every team member who can sign in (the design's empty list: "you get an email").
- **"How to reach the shop"** uses the contact e-mail and phone of Réglages; a detail not set is left out.

#### The team: "Commandes"

**The list** (`Admin-orders-light`, `Admin-orders-phone-light`), opened by the dashboard's "Commandes" (already its first section):

- Tabs with their counts, in the design's order: Toutes, À confirmer, En préparation, En route, Livrées, Retournées, Annulées. It opens on "À confirmer".
- A search by order number, phone number or name, and a period: Aujourd'hui, 7 derniers jours, 30 derniers jours, Tout.
- Columns: Commande (number and date), Client (name and phone), Ville, Articles ("2 hoodies"), Paiement, Statut (mark and word), Total. On an order to confirm, under the customer: the unanswered calls ("2 appels sans réponse") and the parcels this phone number refused before ("1 colis refusé"), in red from one.
- Newest first, 50 at a time: "Commandes 1 à 50 sur 120 · Précédente · Suivante".
- On a phone, each order is a card: number and status, "client, ville", "paiement, date", total.
- **Several orders at once** (on a computer, as the design): a box on each row and one in the header ticks the orders shown. With orders ticked, a bar says "[2] commandes sélectionnées" with "Confirmer les [2]" (offered when every order ticked is to confirm), "Imprimer les bons de livraison" and "Effacer la sélection". Confirming several confirms each one as "Confirmer la commande" does, e-mail included, then says how it went: "[2] commandes confirmées." and, for any that moved meanwhile, "[1] commande n'a pas pu être confirmée : elle a changé."
- **"Exporter"** (on a computer): a spreadsheet file (CSV, opened by Excel or Google Sheets) of the orders the list shows, with its tab, search and period: number, date, status, customer, phone, e-mail, address, city, governorate, postal code, pieces, subtotal, delivery, total, payment, delivery company, tracking number. Semicolons between columns and the file marked as UTF-8, so French Excel opens it with its accents *(my call)*.
- **No orders yet** (`Admin-orders-empty-light`): "Pas encore de commandes." and "Quand un client commande, sa commande apparaît ici et tu reçois un e-mail. Les commandes payées à la livraison attendent que tu les confirmes." with "Voir la boutique".

**The order's page** (`Admin-order-light`, `Admin-order-phone-light`), `/commandes/TV-1001`:

- At the top: "Commande TV-1001", its status, the actions of its status (below) and "Imprimer le bon de livraison".
- **Articles:** hoodie (photo while the hoodie has one, name, line), colour and size, quantity, price; subtotal, delivery, total; "Paiement à la livraison : le livreur encaisse [total]."
- **Suivi** (the design's "Progress"): the steps with their date and time, "Commande passée", "À confirmer: appelle le client avant de confirmer", then En préparation, En route, Livrée (or Annulée, Retournée), with each unanswered call and each e-mail not sent ("E-mail non envoyé : confirmation" and "Renvoyer") at its moment, and who did what.
- **Note pour l'équipe:** "Seuls toi et ton équipe la voyez." and "Enregistrer la note".
- **Client:** name, phone, e-mail, "Appeler le client" (a link that calls), "Commandes avant celle-ci" and "Colis refusés" (orders and returned parcels with this phone number).
- **"Corriger"** (while the order is À confirmer or En préparation): the customer's name, e-mail, phone and the address (address, city, governorate, postal code) become fields, with "Enregistrer" and "Annuler". The price never changes: a governorate whose delivery costs another price is refused ("La livraison dans ce gouvernorat coûte un autre prix : annule la commande et laisse le client commander à nouveau."). The history notes who corrected what; no e-mail is sent for it (a corrected e-mail address can be sent the order's e-mails again with "Renvoyer").
- **Livraison:** the address; "Transporteur" (the companies of Réglages) and "Numéro de suivi", "Ajouté quand tu remets le colis.", with "Expédier".
- **On a phone:** a bar at the bottom with "Appeler" and the main action ("Confirmer la commande").

**Statuses and moves:**

| From | Action | To | Also |
|------|--------|----|------|
| À confirmer | "Confirmer la commande" (after the call) | En préparation | E-mail "confirmed" |
| À confirmer | "Pas de réponse" | À confirmer | One more unanswered call, noted with when and who |
| À confirmer, En préparation | "Annuler la commande" (asked to confirm: "Les pièces reviennent en stock et le client reçoit un e-mail.") | Annulée | Pieces back in stock; e-mail "cancelled" |
| En préparation | "Expédier", with the delivery company and the tracking number | En route | E-mail "on its way" |
| En route | "Marquer livrée" | Livrée | |
| En route | "Marquer retournée" (asked to confirm) | Retournée | Pieces back in stock; one more refused parcel for this phone number |

- Livrée, Retournée and Annulée are final. A tracking number mistyped can be corrected while the order is En route (no e-mail).
- **The delivery slip** (one order, or every order ticked): a page to print from the browser, one slip per sheet: the shop's name, phone and e-mail; "Bon de livraison", the order's number and date; "Destinataire": name, phone, address, city, governorate, postal code; the pieces (name, colour, size, quantity); "Montant à encaisser : [184,500 TND]"; the delivery company and tracking number once recorded. Printing changes nothing on the order. An order cancelled has no slip.
- **Two team members on one order:** each action names the status it starts from; if the order moved meanwhile, it is refused ("Cette commande a changé. Recharge-la.") and the page reloads.

#### The owner: "Réglages"

`Admin-settings-light`: one page, one "Enregistrer les modifications" for all of it, in the design's parts:

- **Boutique:** contact e-mail, contact phone, Instagram account ("Affiché dans le pied de page et sur la page d'accueil": used by the next piece; the e-mails use the e-mail and phone now).
- **Livraison:** a table of areas, each with its name, its governorates, its time (from and to, in working days) and its price in TND; "Ajouter une zone". Each governorate belongs to one area at most; a governorate in none can't be delivered to. Under it, "Livraison offerte dès (TND)" for every area, "Laisse vide pour toujours facturer la livraison." To start: one area, "Toute la Tunisie", every governorate, 2 to 4 days as a starting value, and no price: "[Prix à définir]" until the owner types it (the checkout delivers nowhere while no area has a price).
- **Transporteurs** *(my addition: the order page's "Transporteur" list comes from here)*: each company's name and an optional tracking link containing `{numero}` (for example `https://exemple.tn/suivi/{numero}`). A company used by an order can be hidden, not deleted.
- **Retours:** "Jours pour renvoyer un hoodie" (at least 10 working days by law, [legal](../legal/README.md)): kept for the help pages of the next piece.
- **Paiement:** "Paiement à la livraison: le livreur encaisse l'argent." Shown, nothing to set until card payment.

#### The hoodies and drops, with orders

- **"+ 3 à envoyer"** next to each stock number on a hoodie's page: the pieces of that colour and size in orders À confirmer or En préparation. With the stock, it matches a count of the shelf.
- **Deleting a hoodie** somebody ordered is refused: "Ce hoodie a été commandé : tu peux le passer en Brouillon, pas le supprimer." Removing a colour or a size that an order in progress has is refused when saving, with the colour or size named.
- **The drops list's "Pièces vendues":** the pieces of the drop's hoodies in orders that aren't cancelled or returned.

### Texts

Store texts in French with "tu" and in English; dashboard texts in French only. A number or a word in brackets comes from the order or Réglages.

| Where | French | English |
|-------|--------|---------|
| Checkout title / back | Commande · Retour au sac | Checkout · Back to the bag |
| Guest line | Tu commandes sans compte. | You are checking out as a guest. No account is needed. |
| Contact | Contact · Adresse e-mail · Pour la confirmation de ta commande. · Numéro de téléphone · Pour la livraison. | Contact · Email address · For your order confirmation. · Phone number · For the delivery. |
| Address | Adresse de livraison · Prénom · Nom · Adresse · Rue et numéro, immeuble, étage. · Ville · Gouvernorat · Choisis un gouvernorat · Code postal (facultatif) | Delivery address · First name · Last name · Address · Street and number, building, floor. · City · Governorate · Choose a governorate · Postal code (optional) |
| Delivery | Livraison · Choisis ton gouvernorat pour voir la livraison. · [2] à [4] jours ouvrés · Offerte · On ne livre pas encore dans ce gouvernorat. | Delivery · Choose your governorate to see the delivery. · [2] to [4] working days · Free · We don't deliver to this governorate yet. |
| Payment | Paiement · Paiement à la livraison · Tu paies quand ton colis arrive. | Payment · Pay on delivery · You pay when your parcel arrives. |
| Order button | Passer la commande · En passant ta commande, tu acceptes nos Conditions générales de vente. | Place order · By placing your order you accept our Terms of sale. |
| Summary | Ta commande · Voir ta commande · Noir, taille M, quantité 1 · Sous-total · Livraison · Total · Modifier le sac | Your order · Show your order · Black, size M, quantity 1 · Subtotal · Delivery · Total · Change the bag |
| Errors box | Ta commande n'a pas été passée. · Corrige le champ marqué ci-dessous, puis passe-la à nouveau. / Corrige les [3] champs marqués ci-dessous, puis passe-la à nouveau. | Your order was not placed. · Fill in the field marked below, then place it again. / Fill in the [3] fields marked below, then place it again. |
| Field errors | Indique une adresse e-mail comme nom@exemple.com. · Indique ton numéro de téléphone. · Indique un numéro tunisien à 8 chiffres. · Indique ton prénom. · Indique ton nom. · Indique ton adresse. · Indique ta ville. · Choisis ton gouvernorat. · Le code postal a 4 chiffres. | Enter an email address like name@example.com. · Enter your phone number. · Enter a Tunisian number with 8 digits. · Enter your first name. · Enter your last name. · Enter your address. · Enter your city. · Choose your governorate. · The postal code has 4 digits. |
| Refusals | Ton sac a changé : vérifie ta commande avant de la passer. · Le total a changé : vérifie-le avant de passer ta commande. · Trop de commandes depuis cette connexion. Réessaie dans quelques minutes. · La boutique ne répond pas pour l'instant. Réessaie dans un moment. | Your bag has changed: check your order before placing it. · The total has changed: check it before placing your order. · Too many orders from this connection. Try again in a few minutes. · The shop isn't answering right now. Try again in a moment. |
| Order received | Commande reçue · Merci, [prénom]. Ton numéro de commande est [TV-1001]. On a envoyé le détail à [e-mail]. · Et maintenant ? · On t'appelle pour confirmer ta commande, puis on prépare ton colis. · Livraison en [2] à [4] jours ouvrés. · Tu paies [184,500 TND] à la livraison. · Continuer mes achats · Nous contacter à propos de cette commande · Livrée à · Paiement | Order received · Thank you, [first name]. Your order number is [TV-1001]. We sent the details to [email]. · What happens next · We call you to confirm your order, then prepare your parcel. · Delivery in [2] to [4] working days. · You pay [184.500 TND] when the parcel arrives. · Continue shopping · Contact us about this order · Delivered to · Payment |
| E-mail subjects | Ta commande [TV-1001] est reçue · …est confirmée · …est en route · …est annulée | Your order [TV-1001] is received · …is confirmed · …is on its way · …is cancelled |
| Team e-mail subject | Nouvelle commande [TV-1001] · [184,500 TND] | — |
| Dashboard list | Commandes · Toutes · À confirmer · En préparation · En route · Livrées · Retournées · Annulées · Rechercher · Aujourd'hui · 7 derniers jours · 30 derniers jours · Tout · Commande · Client · Ville · Articles · Paiement · Statut · Total · [2] hoodies · Paiement à la livraison · Commandes [1] à [50] sur [120] · Précédente · Suivante · [2] appels sans réponse · [1] colis refusé | — |
| Dashboard empty list | Pas encore de commandes. · Quand un client commande, sa commande apparaît ici et tu reçois un e-mail. Les commandes payées à la livraison attendent que tu les confirmes. · Voir la boutique | — |
| Dashboard order | Commande [TV-1001] · Articles · Hoodie · Couleur et taille · Quantité · Prix · Paiement à la livraison : le livreur encaisse [184,500 TND]. · Suivi · Commande passée · Appelle le client avant de confirmer · Note pour l'équipe · Seuls toi et ton équipe la voyez. · Enregistrer la note · Client · Appeler le client · Commandes avant celle-ci · Colis refusés · Livraison · Transporteur · Numéro de suivi · Ajouté quand tu remets le colis. · Appeler | — |
| Dashboard actions | Confirmer la commande · Pas de réponse · Annuler la commande · Expédier · Marquer livrée · Marquer retournée · Renvoyer · E-mail non envoyé : [confirmation] · Cette commande a changé. Recharge-la. | — |
| Correcting | Corriger · Enregistrer · Annuler · La livraison dans ce gouvernorat coûte un autre prix : annule la commande et laisse le client commander à nouveau. · Coordonnées corrigées | — |
| Several orders, export | [2] commandes sélectionnées · Confirmer les [2] · Imprimer les bons de livraison · Effacer la sélection · [2] commandes confirmées. · [1] commande n'a pas pu être confirmée : elle a changé. · Exporter | — |
| Delivery slip | Imprimer le bon de livraison · Bon de livraison · Commande [TV-1001] du [13/12/2026] · Destinataire · Articles · Montant à encaisser : [184,500 TND] · Transporteur · Numéro de suivi | — |
| Dashboard statuses | À confirmer · En préparation · En route · Livrée · Retournée · Annulée | — |
| Réglages | Réglages · Enregistrer les modifications · Boutique · E-mail de contact · Téléphone de contact · Instagram · Affiché dans le pied de page et sur la page d'accueil. · Livraison · Zone · Gouvernorats · Délai · Prix en TND · Ajouter une zone · Livraison offerte dès (TND) · Laisse vide pour toujours facturer la livraison. · Transporteurs · Lien de suivi · Retours · Jours pour renvoyer un hoodie · Paiement · Paiement à la livraison · Le livreur encaisse l'argent. | — |
| Hoodies and drops | + [3] à envoyer · Ce hoodie a été commandé : tu peux le passer en Brouillon, pas le supprimer. · Pièces vendues | — |

The e-mails' bodies follow the table of "The e-mails" above, in the same voice; their exact wording is left to the builder, checked in the tests.

### Data

New tables (the diagram in [database.md](../database.md) is regenerated):

| Table | Field | Meaning |
|-------|-------|---------|
| `Order` | `id` | Unique id |
| | `number` | The number customers and the team say: 1001, 1002… shown as `TV-1001` (unique, increasing) |
| | `key` | The key the store drew for this try (unique): the same key answers the same order |
| | `status` | `toConfirm`, `beingPrepared`, `onItsWay`, `delivered`, `returned`, `cancelled` |
| | `locale` | `fr` or `en`: the customer's e-mails |
| | `email`, `phone` | The customer's; the phone kept as its 8 digits |
| | `firstName`, `lastName`, `address`, `city`, `governorate`, `postalCode` | The delivery address; `governorate` is one of the 24 keys; `postalCode` optional |
| | `payment` | `cashOnDelivery` (the only one in Phase 1) |
| | `subtotalMillimes`, `deliveryMillimes`, `totalMillimes` | As the customer saw them |
| | `deliveryAreaName`, `deliveryDaysFrom`, `deliveryDaysTo` | A copy of the area used |
| | `deliveryCompanyId`, `trackingNumber` | Recorded at "Expédier" |
| | `note` | The team's note, at most 1,000 characters |
| | `createdAt`, `updatedAt` | |
| `OrderLine` | `id`, `orderId` | Deleted with its order |
| | `variantId` | The size of the colour, for the stock; emptied if the size is removed once its orders are finished |
| | `productId` | The hoodie: a hoodie with orders can't be deleted |
| | `slug`, `name`, `line`, `colourKey`, `colourNameFr`, `colourNameEn`, `size`, `quantity`, `priceMillimes` | A copy of the piece as bought |
| `OrderEvent` | `id`, `orderId`, `createdAt` | One step of the order's history |
| | `type` | `placed`, `confirmed`, `noAnswer`, `detailsCorrected`, `cancelled`, `shipped`, `trackingCorrected`, `delivered`, `returned`, `emailFailed`, `emailSent` |
| | `teamMemberId` | Who did it (empty: the customer or the store) |
| | `detail` | What it needs: which e-mail, the company and tracking number, the details before and after a correction |
| `DeliveryArea` | `id`, `position` | In the order Réglages shows |
| | `name`, `governorates` | Its governorates (keys), none in two areas |
| | `daysFrom`, `daysTo` | The delivery time in working days |
| | `priceMillimes` | Empty: not deliverable yet |
| `DeliveryCompany` | `id`, `name`, `trackingUrl`, `hiddenAt`, `position` | `trackingUrl` contains `{numero}`; hidden companies stay on their orders |
| `StoreSettings` | `id` (one row) | |
| | `contactEmail`, `contactPhone`, `instagram` | Optional |
| | `freeDeliveryFromMillimes` | Empty: delivery is always charged |
| | `returnDays` | Days to send a hoodie back |

- **The governorates** (24, with their French and English names) live in the shared rules (`@tunivibe/schemas`), not in a table.
- **Refused parcels** and **orders before this one** are counted, not stored: the orders `returned`, and all earlier orders, with the same phone number.
- **Unanswered calls** are the order's `noAnswer` events.
- **"+ à envoyer" and "pièces vendues"** are counted from the order lines.
- The bag's lines are deleted when its order is placed; the bag stays, empty, under its secret.

### API

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/store/delivery` | Anyone | For each governorate that can be delivered to: its area's name, days and price; the free delivery amount |
| POST | `/api/store/orders` | The bag's holder (`X-Bag`) | Places the order from the bag: the form, the total shown and the key. Answers the order as the "order received" page shows it |
| GET | `/api/admin/orders` | Team | The list: `status`, `q` (number, phone or name), `period`, `page`; the counts per status |
| GET | `/api/admin/orders/export` | Team | The same filters, every order matching them, as a CSV file |
| GET | `/api/admin/orders/slips` | Team | `numbers` (at most 50): those orders as their slips show them |
| GET | `/api/admin/orders/:number` | Team | An order with its lines, history, refused parcels, earlier orders and unanswered calls |
| POST | `/api/admin/orders/:number/confirm`, `/no-answer`, `/cancel`, `/deliver`, `/return` | Team | The moves of "Statuses and moves", each with the status it starts from |
| POST | `/api/admin/orders/:number/ship` | Team | The company and the tracking number; again while En route to correct the number |
| PUT | `/api/admin/orders/:number/note` | Team | The team's note |
| PUT | `/api/admin/orders/:number/details` | Team | Corrects the customer's details and address, with the status it starts from; refused (409 `deliveryPrice`) for a governorate whose delivery costs another price |
| POST | `/api/admin/orders/:number/emails/:email` | Team | Sends one of the order's e-mails again (`received`, `confirmed`, `shipped`, `cancelled`, `team`) |
| GET, PUT | `/api/admin/settings` | Team | All of Réglages, saved at once |

- **Placing an order** runs in one transaction that locks the bag's sizes (`SELECT … FOR UPDATE`, in id order, as holding does): each line must be on sale and have its quantity free (its stock minus the pieces held in other bags); the stock goes down by each line's quantity, the order and its lines are written, the bag's lines deleted. The prices are today's, the delivery the area of the governorate sent, free from the amount.
- **Refusals** (409, with `reason`): `bagChanged` (a line not available or not on sale, or the bag empty; with the bag as the panel shows it), `totalChanged` (the total differs from the one sent; with the new figures), `noDelivery` (the governorate has no area, or its area no price). 400 for a field that breaks the rules, with the field. 429 beyond 30 tries in 10 minutes per connection.
- **The key:** an order already saved with the same key answers it again, without placing anything.
- **The dashboard's moves** update the order only if its status is still the one named (`WHERE status = …`); otherwise 409 `changed`. Confirming several orders is one `confirm` per order, sent by the dashboard.
- **The hoodies' routes** add "+ à envoyer" per colour and size to a hoodie's page, refuse deleting a hoodie with orders and removing a colour or size an order in progress has (409 with the reason); the drops list adds "pièces vendues".
- Bodies are checked with Zod, in the shared rules; the store's routes are never cached.

### Web store

- **Pages:** `pages/commande/index.vue` (`/fr/commande`, `/en/checkout`) and `pages/commande/merci.vue` (`/fr/commande/merci`, `/en/checkout/thanks`). Both drawn in the browser (`<ClientOnly>`, as the bag): the server never knows the bag or the order.
- **The bag's "Commander"** becomes a link to the checkout, closing the panel.
- **The bag store** (`useBag`) learns that an order emptied the bag: after the "order received" page, the header shows no count.
- **The next-drop band** isn't shown on the checkout, as the home page's design says ([home.md](home.md)).
- **Phone and e-mail fields** use the right keyboards (`type="tel"`, `type="email"`, `autocomplete` set for every field).

### Dashboard

- **Commandes:** `views/orders/OrdersView.vue` and `views/orders/OrderView.vue` (`/commandes`, `/commandes/:number`), named as the dashboard's other views, following the design's screens and the dashboard's existing parts; the slips on a page of their own (`/commandes/bons?numeros=…`) that opens the browser's printing, styled for paper.
- **Réglages:** `views/settings/SettingsView.vue` (`/reglages`), saved at once with the pages' existing "saved" behaviour (`useSavedForm`).
- **The status marks** as the design: À confirmer the only red chip; En préparation a hollow dot; En route a full dot; Livrée a check; Retournée an arrow, grey; Annulée a cross, grey.
- **Hoodies and drops:** "+ à envoyer" on the hoodie's page, the refusal to delete, the drops list's "Pièces vendues".

### Rules, edge cases and errors

- **A hold that ended while filling the form:** the order still goes through if every piece is free; otherwise `bagChanged`, and the summary shows which line is "Plus disponible".
- **A hoodie taken off sale meanwhile:** `bagChanged`; the line shows as in the bag ("Ce hoodie n'est plus en vente.").
- **A price or a delivery fee changed meanwhile, or the subtotal crossed the free delivery amount:** `totalChanged`; the page shows the new figures and the customer presses again.
- **Pressing twice, or an answer lost:** the same key answers the same order; the button waits while the order is sent (10 seconds at most, as the bag's requests).
- **The phone number:** spaces, dots and dashes are ignored, and `+216` or `00216` in front; 8 digits are left, the first from 2 to 9. Shown as `22 345 678`.
- **Limits:** e-mail at most 254 characters, names 60, address 200, city 80; postal code 4 digits when given; note 1,000. A correction follows the checkout's rules.
- **The export** holds what the list shows, however many pages: the customers' personal data leave the dashboard in that file, so it is for the team only, as the dashboard is.
- **Editing a hoodie's stock while an order comes in:** the hoodie page already writes a stock number only if it is still the one it showed ([hoodies.md](hoodies.md)); an order placed meanwhile makes the save refuse that number instead of undoing it.
- **Réglages:** a governorate in two areas, an area without a name, days from after days to, a price or free amount that isn't an amount, a tracking link without `{numero}`, an e-mail address that isn't one, fewer than 10 return days: refused with the field. Removing an area or a company never changes an order.
- **The stock and the bag:** an order's pieces leave the stock, and the bag's lines go with the order, so they are counted once.

### Security and permissions

- The store's routes are public: placing an order needs the bag's secret; 30 tries in 10 minutes per connection (behind the live site's proxy, the API must trust one proxy hop first, [architecture](../architecture.md#hosting)). Fake orders are what the team's call catches; cancelling puts their pieces back.
- Nobody outside the team can read an order: the "order received" page shows only what its own browser kept, and there is no order lookup for customers before accounts (Phase 2). Order numbers increase, so they show how many orders were placed: acceptable *(my call)*.
- The dashboard's routes need a signed-in team member, as every `/api/admin` route.
- The customers' details (names, phone numbers, addresses) are personal data: declaring them to the INPDP is in the legal checklist before going live ([legal](../legal/README.md)).

### Testing

- **API:** placing an order takes the pieces out of stock, empties the bag and answers the order; the same key answers the same order once; two bags and one last piece: one order only; a hold that ended with the pieces still free: ordered; not free or off sale: `bagChanged`; a changed price or delivery fee: `totalChanged`; free delivery from the amount; a governorate without area or price: `noDelivery`; the fields' rules; 429; every move from the right status and refused from another (`changed`); a correction, and a governorate with another delivery price refused; the export's columns and filters; the slips' orders; cancel and return put the pieces back; refused parcels and earlier orders counted by phone; the e-mails sent at each step in the right language, a failure noted and "Renvoyer"; the note; Réglages' rules; "+ à envoyer", "pièces vendues", deleting a hoodie with orders and removing a colour or size in an order in progress refused.
- **Store:** the checkout's fields, errors box and keyboards; the delivery option per governorate and "Offerte"; the summary and its countdown; the refusals shown; a double press placing one order; the "order received" page, with and without what the browser kept; the bag's "Commander"; the bag empty afterwards; English.
- **Dashboard:** the list's tabs, counts, search, period, pages and marks; the empty list; ticking orders, confirming several with its summary, the slips of one or several orders, the export with the list's filters; "Corriger", and a governorate with another delivery price refused; the order's page and its actions per status; "Pas de réponse"; cancelling and returning with their questions; "Expédier"; a move refused because the order changed; "Renvoyer"; the note; Réglages and its errors; the phone's bar and cards; the hoodie's "+ à envoyer" and refusals; the drops list's "Pièces vendues".
- **By hand:** a whole order from the bag to "Livrée" with e-mails printed by the API, at 1440, 1024, 820, 390 and 360 for the checkout and the dashboard; two browsers and one last piece at the checkout.

### Left to the builder

How the API's module, the store's components and the dashboard's views are split; the e-mails' exact wording within the table above; the history's labels; the order of Réglages' parts.

### Open questions

- **Delivery company and prices:** still open in the [vision](../vision.md). Réglages lets the owner type them once known; nothing is delivered until an area has a price.
- **Contact details and the return period:** the owner types them in Réglages.
- **The terms of sale** (§7, a product no longer available: "nous annulons cette partie de la commande") promise something the team can't do: an order's pieces can't be removed, only the whole order cancelled. Reworded with the legal pages of the next piece.

---

## 3. Shipped

- **Shipped on:** 2026-12-13 (branch `feature/orders`)
- **What changed from the design:**
  - **The e-mails' prices follow the shop's format,** "97 TND" for whole dinars and "89,500 TND" otherwise, as the store shows them. They are sent before the store gets its answer (never failing the order), so the "order received" page follows them; a slow Brevo makes placing an order slower. The team's e-mail is always in French.
  - **"Commander" in the bag is a link to the checkout,** and opening the checkout holds the bag again when its hold ended, as opening the bag does. A governorate with no priced area is caught before sending ("On ne livre pas encore dans ce gouvernorat."). "Nous contacter à propos de cette commande" writes to the shop's contact e-mail, with the order's number as subject, and shows only when one is set.
  - **Réglages has its own small save** (not the one the hoodies and drops share), and a delivery price of "0" is allowed: the area costs nothing. A company left out is hidden instead of deleted when an order carries it.
  - **The list's address is in French** (`?statut=toutes`, `periode=7j`…). The search matches a number, the phone's 8 digits, or part of a first or last name (a full name typed with a space finds nothing). The parcels refused beside a customer are their other orders returned, by phone.
  - **"Corriger" notes only the fields that changed,** with before and after, and checks the delivery price only when the governorate changes.
  - **The cancelling question answers "Garder la commande"** rather than "Annuler", which would read as cancelling. The order page offers the visible delivery companies from Réglages, and points to Réglages when there are none.
  - **The drops list's column is "Vendues"** ("[12] sur [40] pièces vendues", 40 being the pieces sold and those left), with a bar. Removing a colour or size with pieces in orders not finished, and deleting a hoodie somebody ordered, are refused with the hoodie page's notices naming them.
  - **Found by hand, now fixed:** the "order received" page put the order below the message on a computer (its two columns now follow the screen's width); the order page squeezed each piece into four narrow columns on a phone and beside the customer at 1024 (it now stacks them as the design's phone screen, by the card's own width, and says "Quantité 2"); the orders list's search field and its second lines had no style; on a phone the checkout's folded summary and the order panel didn't sit on the page's edges.
  - **Found in the final review, now tested:** a customer's name or address starting with `=`, `+`, `-` or `@` could run as a formula in the team's Excel (the export now writes a `'` first); the checkout waited for every e-mail before answering, so a slow Brevo could say "La boutique ne répond pas" for an order placed (it now answers first, and Brevo gets 10 seconds); "Le total a changé" came back on every press when a delivery price changed (the delivery is now read again too); a delivery that failed to load read "On ne livre pas encore dans ce gouvernorat." and blocked ordering (it now says the shop doesn't answer and asks again); a bag with a piece no longer available could never be ordered and only said "Ton sac a changé" (it now asks to remove that piece, with "Modifier le sac", and sends nothing); "Corriger" answered a refused field with a connection error (each field now says its problem, checked before sending too); "Renvoyer" couldn't send the e-mails to a corrected address, and could send "confirmée" after a cancellation (it now offers only the e-mail that fits the status, and after a corrected address); the history didn't say what a correction changed; "Confirmer les 2" didn't name the order refused; the e-mails' totals ran together on one line.
- **Left for later** (found in the final review, small or rare):
  - **Corrections:** a correction to another area at the same price keeps the old area's name and days (the confirmation e-mail can give the old delivery time); a full name typed with a space finds nothing in the search.
  - **Rare failures:** holding a bag and changing a quantity lock the sizes before the bag, the reverse of the checkout, and cancelling or returning puts pieces back unsorted: two of them at once can end in a 500 (retried safely); a NUL in a field gives a 500 instead of a refusal; bidi characters can reorder a printed address; Réglages has no version (the last save wins, and two at once can fail).
  - **Small:** "1 jours ouvrés" when an area is 1 to 1 day; the e-mails give the order's number in their subject only; a known order key answers its order before the bag's secret is checked; "order received" shows any `?commande=` text when nothing is kept in the tab.
  - **Tests to add:** the e-mails showing the copy after a hoodie changed; a return where one line's size is gone and another's isn't.
  - **Before the first drop:** set Prisma's transaction time limits and pool size for drop day; `Cache-Control: no-store` on the export and the slips.
- **Checked by hand** on a separate copy (a throwaway database filled by `pnpm db:seed` with stand-in photos, the API printing its e-mails, the store built apart from the running development server, the dashboard on its own port) at 1440, 1024, 820, 390 and 360: prices and companies set in Réglages; an order from the bag to "Livrée" (the errors box, the delivery per governorate, "Commande reçue", the received, team, confirmed and shipped e-mails with the tracking link); "Pas de réponse"; "Corriger" a phone number; cancelling, with its e-mail and the piece back in stock; two orders confirmed together; the slips of two orders (an Arabic address with quotes; the print itself stubbed); the export (its UTF-8 mark, the address quoted); two browsers and one last piece (the checkout refused with "Ton sac a changé" and the line "Plus disponible"). A real phone, a real printer and Excel are left to the owner.
- **The owner's own database** gets the orders' tables at the next `pnpm db:migrate`.
- **Modules:** [api-orders](../modules/api-orders.md), [api-settings](../modules/api-settings.md), [web-checkout](../modules/web-checkout.md), [dashboard-orders](../modules/dashboard-orders.md), [dashboard-settings](../modules/dashboard-settings.md), [api-bag](../modules/api-bag.md), [api-email](../modules/api-email.md), [api-hoodies](../modules/api-hoodies.md), [api-drops](../modules/api-drops.md), [schemas](../modules/schemas.md), [web-bag](../modules/web-bag.md), [dashboard-hoodies](../modules/dashboard-hoodies.md), [dashboard-drops](../modules/dashboard-drops.md)
