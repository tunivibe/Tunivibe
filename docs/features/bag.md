# Bag

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-12

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The customer's bag: "Ajouter au sac" on the hoodie page and the quick size buttons on cards put pieces in it; a panel shows them with their quantities and the subtotal, and leads to the checkout. The pieces in a bag are held for the customer for 15 minutes, as in the design's `Bag-panel-desktop-light`, `Bag-phone-light` and `Bag-empty-light`.

### Why

Without a bag nothing can be ordered: it is the step between choosing a hoodie and the checkout. Drops sell out fast; holding the pieces for 15 minutes lets a customer who chose their size finish their order without losing it to someone faster.

### Who uses it

Customers, mostly on a phone, often on drop day.

### User stories

- As a *customer*, I want to put a hoodie in my size in my bag, and see it there with its price.
- As a *customer*, I want the piece I chose to be kept for me while I finish my order.
- As a *customer*, I want to change a quantity or remove a piece.
- As a *customer*, I want my bag to still be there when I come back later.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The bag panel as in the design: from the side on a computer, full screen on a phone; the empty bag; the header's count; `/fr/sac` (`/en/bag`) showing the same bag as a page.
  - "Ajouter au sac" on the hoodie page and the phone's bar adding to the bag; the quick size buttons on cards (computer).
  - Holding the pieces of a bag for 15 minutes, so others see them sold out meanwhile *(owner's choice)*.
  - Public API routes for the bag, through the one rule of [drops](drops.md#which-hoodies-are-on-sale).
- **Not in this feature:**
  - The checkout and the order: the next feature. "Commander" holds the bag again; the checkout feature makes it lead to the checkout and turns the held pieces into an order.
  - Customer accounts and a bag shared between devices (Phase 2), card payment (Phase 3), discount codes (Phase 3).
  - Showing held pieces in the dashboard: the team's stock numbers stay the real stock *(my call)*.
- **It would be a failure if:** two customers held the same last piece; a piece stayed held after its 15 minutes; holds changed the team's stock numbers; a customer could hold a hoodie that isn't on sale; one person or a bot could hold a whole drop; the bag showed a price other than today's.

### Approaches

Choices made with the owner on 2026-12-12:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| Are the pieces in a bag held? | No hold: the first to order gets the piece; or hold them 15 minutes | **Hold them 15 minutes:** on drop day, a customer who chose their size keeps it while finishing their order. |
| The rest of the bag | As proposed: the calls below | **Approved as proposed** ("Looks right"). |

How it is built *(my calls)*:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| How a hold ends | Each held line carries the moment its hold ends, and counts only until then; or take the pieces out of stock and give them back with a background job | **The moment, read from the clock:** nothing has to run for a hold to end (as drops come out by the clock, [D-026](../decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)), and the team's stock numbers never change. |
| How a bag is recognised | A secret kept in the customer's browser and sent with each request; or a cookie | **A secret in the browser:** the store and the API are on two addresses (`tuni-vibe.com`, `api.tuni-vibe.com`), where cookies are awkward; the bag is drawn in the browser only. |
| Two customers and the last piece | Lock the size's stock row while holding; or check then write | **Lock it:** holding happens in one database transaction that locks the size's row, so exactly one of them gets the last piece. |

### How it works

```
┌ Ton sac · 2 pièces ─────────────────── ✕ ┐
│ Réservé pour toi encore 14:32            │
│ [photo] Hoodie Nuit           99 TND     │
│         Noir, taille M   [−] 1 [+]       │
│         Retirer                          │
│ [photo] Hoodie Sable          89,500 TND │
│         Ma phrase à moi                  │
│         Camel, taille L  [−] 1 [+]       │
│         Retirer                          │
│ ──────────────────────────────────────── │
│ Sous-total                   188,500 TND │
│ La livraison s'ajoute au moment de       │
│ commander. Paiement à la livraison.      │
│ [            Commander               ]   │
│ Continuer mes achats                     │
└──────────────────────────────────────────┘
```

**Adding** (as in the design):

- "Ajouter au sac" on the hoodie page (and the phone's bar), once a size is chosen, adds one piece of that hoodie, colour and size, and opens the panel.
- **The quick size buttons on cards** (the design's "Ajout rapide", on the shop's cards and the hoodie page's "Tu aimeras aussi"; not the home page's, as in the design): on a computer, the card's sizes in stock in the colour shown become buttons ("Ajouter la taille M au sac") that add one piece and open the panel. A sold-out size isn't a button. On a phone the cards show no sizes, as in the shop's design, so no quick add *(as in the design)*.
- **When it can't be added:** the size's last pieces are held or sold → "Cette taille vient d'être prise." and the hoodie page shows the size crossed out; the customer already has the last pieces of that size in their own bag → "Tu as déjà la dernière pièce de cette taille dans ton sac."; the limit is reached → "3 pièces maximum par taille." or "10 pièces maximum dans le sac."; the shop isn't answering → "La boutique ne répond pas pour l'instant. Réessaie dans un moment." The message shows next to the button that was pressed; nothing is added.

**The hold** *(owner's choice: 15 minutes; how it runs, my calls)*:

- **The whole bag is held 15 minutes from the last piece added** (or raised with "+"): one countdown at the top of the panel, "Réservé pour toi encore 14:32", on the API's clock (as the band's countdown). Removing a piece or lowering a quantity never adds time.
- **While held, others see those pieces sold out:** the shop, the hoodie page, the home page and "Tu aimeras aussi" count a size as having a piece left only when its stock is above the pieces held in all bags. A hold that ends gives the pieces back at once, with nothing to run.
- **The holder never sees their own pieces sold out** *(my call, from "everyone else")*: the pages are drawn on the server, which doesn't know the bag, so in the browser a size the customer holds in their bag is never shown crossed out on the hoodie page or on a card; adding one more of it is checked by the API as any other.
- **Opening the bag while it is held changes nothing:** the countdown goes on.
- **When the hold ends:** the pieces stay in the bag, each marked "Plus réservé", and the countdown is replaced by "Ta réservation est terminée." Opening the bag again, or pressing "Commander", holds again for 15 minutes every piece still available; a piece that isn't ("Plus disponible": taken by someone else, or sold) is marked so, with "Retirer", and doesn't count in the subtotal.
- **No hold lasts forever** *(my call, so no one keeps a drop by holding again and again)*: a piece is held at most 30 minutes in total from when it was first held (the first 15 minutes and one more). After that it stays in the bag, "Plus réservé", and can still be ordered while pieces are left, but holds nothing; the panel then says "Tu peux encore commander les pièces disponibles." Removing it and adding it again starts over, within the limits below.
- **A hoodie no longer on sale** *(my call: it may have moved into a drop not out yet, whose hoodies stay hidden)*: its line shows only "Ce hoodie n'est plus en vente." and "Retirer", without its name, photo, price or link.
- **Limits, so one person can't block a drop** *(my call)*: at most 3 pieces of the same hoodie, colour and size, and 10 pieces in the bag; and from one connection (IP address), at most 60 actions that hold pieces in 10 minutes (the API's existing limiter; 60 because many customers of one mobile network can share an address on drop day); beyond: "Trop de demandes. Réessaie dans quelques minutes."

**The panel** (as in the design):

- From the right on a computer (a modal side panel), full screen on a phone; "Ton sac", "N pièces"; "Fermer le sac" (✕), Escape and a click outside close it; the focus stays inside while open and goes back to what opened it.
- **A line:** the photo of the colour, the name, the price (today's price, [hoodies](hoodies.md)), the hoodie's line when it has one, "Noir, taille M", "−" quantity "+", "Retirer". The name and photo open the hoodie page in that colour. "−" at 1 is disabled (only "Retirer" removes); "+" at the limit is disabled.
- **Under the lines:** "Sous-total" (the pieces that can be ordered, today's prices), "La livraison s'ajoute au moment de commander. Paiement à la livraison." *(card payment comes in Phase 3, [roadmap](../roadmap.md))*, "Commander", "Continuer mes achats" (closes the panel).
- **Empty:** "Ton sac est vide.", "Les pièces que tu ajoutes s'affichent ici.", "Voir le nouveau drop" (to `/fr/nouveau-drop`).
- **The header:** the bag icon shows the number of pieces (a small burgundy count, hidden at 0) and opens the panel; its label says it ("Sac, 2 pièces"). Without JavaScript the icon goes to `/fr/sac`.
- **`/fr/sac`** shows the same bag as a page, for a direct link; the header's icon opens the panel everywhere else.

**Keeping the bag** *(my call)*: the browser draws the bag's secret itself (random) and keeps it in its storage; the first piece added creates the bag on the server under that secret, so a lost answer never leaves an orphan bag holding pieces; the bag stays 30 days after its last change, then it is deleted. Another tab of the same browser shows the same bag (updated when it gets the focus back). Clearing the browser's data forgets the bag; its holds end by themselves.

**"Commander":** holds the bag again (as above), then, in this feature, does nothing more; the checkout feature makes it open the checkout.

### Texts

| French | English |
|--------|---------|
| Ton sac · 1 pièce · N pièces · Fermer le sac | Your bag · 1 piece · N pieces · Close the bag |
| Réservé pour toi encore 14:32 · Ta réservation est terminée. | Held for you for another 14:32 · Your hold has ended. |
| Noir, taille M · Quantité de Hoodie Nuit · Une de moins · Une de plus · Retirer | Black, size M · Quantity of Hoodie Nuit · One less · One more · Remove |
| Plus réservé · Plus disponible · Ce hoodie n'est plus en vente. · Tu peux encore commander les pièces disponibles. | No longer held · No longer available · This hoodie is no longer on sale. · You can still order the pieces available. |
| Sous-total · La livraison s'ajoute au moment de commander. Paiement à la livraison. · Commander · Continuer mes achats | Subtotal · Delivery is added at checkout. Pay on delivery. · Checkout · Continue shopping |
| Ton sac est vide. · Les pièces que tu ajoutes s'affichent ici. · Voir le nouveau drop | Your bag is empty. · Pieces you add show up here. · See the new drop |
| Cette taille vient d'être prise. · Tu as déjà la dernière pièce de cette taille dans ton sac. · 3 pièces maximum par taille. · 10 pièces maximum dans le sac. · Trop de demandes. Réessaie dans quelques minutes. | This size has just been taken. · You already have the last piece of this size in your bag. · 3 pieces at most per size. · 10 pieces at most in the bag. · Too many requests. Try again in a few minutes. |
| Ajout rapide : choisis une taille · Ajouter la taille M au sac | Quick add: choose a size · Add size M to the bag |
| Sac, 2 pièces | Bag, 2 pieces |

### Data

| Table | Field | Meaning |
|-------|-------|---------|
| `Bag` | `id` | Unique id |
| | `tokenHash` | SHA-256 of the bag's secret (unique); the secret itself is never stored |
| | `createdAt`, `updatedAt` | `updatedAt`: the last change; a bag unchanged for 30 days is deleted |
| `BagLine` | `id` | Unique id |
| | `bagId` | The bag (deleted with it) |
| | `variantId` | The hoodie's colour and size (`Variant`); deleted with it |
| | `quantity` | 1 to 3 |
| | `heldUntil` | When its hold ends; empty or past: not held. All the held lines of a bag share the same moment |
| | `firstHeldAt` | When it was first held: it can't be held again 30 minutes after |
| | `createdAt` | Its place in the bag: the oldest first |

- One line per size of a colour in a bag (`bagId` + `variantId` unique).
- **Pieces held** for a size: the sum of `quantity` of its lines with `heldUntil` later than now, in every bag. **Pieces a customer can have:** its stock minus the pieces held in other bags.
- Bags older than 30 days are deleted when a bag is created (no job to run).

### API

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| POST | `/api/store/bag/lines` | Anyone | Adds one piece (`slug`, `colour`, `size`); creates the bag under the secret sent when it doesn't exist yet; holds the bag for 15 minutes |
| GET | `/api/store/bag` | The bag's holder | The bag, as the panel shows it |
| PUT | `/api/store/bag/lines/:id` | The bag's holder | Sets a line's quantity (0 removes it); raising it holds the bag again |
| POST | `/api/store/bag/hold` | The bag's holder | Holds the bag again for 15 minutes, every piece still available |

- Public, `Cache-Control: no-store`. The bag's secret (drawn by the browser, 32 random bytes) travels in a header (`X-Bag: <secret>`) with every request; an unknown secret answers 404 as a bag that doesn't exist, except when adding, which creates the bag under it. Bodies checked with Zod.
- **The bag's answer:** `now`; `heldUntil` (the bag's hold, empty when none); `lines`, oldest first, each with `id`, `slug`, `name`, `line`, `colour` (`key`, French and English names), `size`, `quantity`, `priceMillimes` (today's), `photo` (the colour's first), `state` (`held`, `notHeld` (the hold ended or reached its 30 minutes, pieces still available), `unavailable` (not enough pieces left for the quantity), `gone` (the hoodie isn't on sale any more: the line then has only `id` and `quantity`, never the hoodie's name, photo, price or address)), `holdable` (whether it can still be held: false after its 30 minutes), and `max` (the most this line can be raised to: the limit, or fewer when fewer pieces are free); `count` (every piece in the bag, which the 10-piece limit counts too); `subtotalMillimes` (the lines that are `held` or `notHeld`).
- **Refusals** (409, with `reason`): `taken` (not enough pieces free; `own: true` when the bag already holds that size's last pieces), `sizeLimit` (3 per size), `bagLimit` (10 in the bag), `notOnSale` (the hoodie isn't on sale: the same answer as an unknown hoodie). 429 beyond the connection's limit.
- **Holding:** in one transaction that locks the size's stock row (`SELECT … FOR UPDATE`), so two bags can't hold the last piece; only hoodies on sale (`onSale(now)`).
- **The store's other routes** (`/api/store/home`, `/hoodies`, `/hoodies/:slug`): a size has a piece left when its stock is above the pieces held in all bags.

### Web store

- A Pinia store keeps the bag in the browser (`useBag`), with its secret in the browser's storage; the panel, the header's count and `/fr/sac` read it. They are drawn in the browser only (the server never knows the bag), so the server's page never disagrees with it.
- The hoodie page's `add` and the cards' quick add call it, then open the panel; the hoodie page learns about a size just taken, and shows it crossed out.

### Rules, edge cases and errors

- **A price changes while a piece is in the bag:** the bag shows today's price; the subtotal follows.
- **The team lowers a stock below the pieces held:** the bag shows the pieces held as they are; the checkout checks the stock again before ordering. *(my call: holds don't stop the team; the dashboard never hides a real number)*
- **A drop not out yet:** its hoodies can't be added (`notOnSale`), whatever the request.
- **A hold ending while the panel is open:** the countdown reaches 0:00, the lines become "Plus réservé" and the message "Ta réservation est terminée." shows; nothing is removed.
- **The API down when opening the bag:** the panel shows the last bag it knew, with "La boutique ne répond pas pour l'instant." and "Réessayer"; never an empty bag that isn't empty.
- **Two tabs:** each reads the bag again when it gets the focus back.
- **Long names and lines** wrap in the panel; nothing widens a 360px screen.
- **Reduced motion:** the panel appears without sliding.
- **Keyboard and screen readers:** the panel is a modal dialog with its title; the quantity is read with its hoodie ("Quantité de Hoodie Nuit : 1"); adding or a refusal is announced; the count in the header is part of the icon's label.

### Security and permissions

- Public. A bag is reached only with its secret (stored hashed, like the team's tokens); a guessed or old secret answers 404. Only hoodies on sale can be added; holds are limited per bag and per connection; the bag never shows stock numbers, only `max`.

### Testing

- **API:** adding creates a bag under the secret sent, and adding again with it doesn't create another; an unknown secret on reading: 404; adding holds for 15 minutes; two bags and one last piece (at the same time): one gets it, the other `taken`; the limits (3 per size, 10 in the bag) and 429; a hoodie of a drop not out: `notOnSale`; a hold that ends gives the pieces back to the shop's and hoodie page's stock, with nothing run; raising holds again, lowering doesn't; holding again after the end: available pieces held, others `unavailable`; not held again 30 minutes after it was first held; opening a held bag doesn't extend it; a hoodie taken off sale: `gone`, with nothing of the hoodie; today's price; a bag older than 30 days deleted; the team's stock numbers unchanged by holds.
- **The store's routes:** a size whose pieces are all held shows sold out on the shop, the hoodie page and the home page, and comes back when the hold ends.
- **Store, components:** adding from the hoodie page and the phone's bar opens the panel; the quick add on a shop card and a "Tu aimeras aussi" card; a size held in one's own bag never shown crossed out; the refusals' messages; the panel's lines, − / + / Retirer, the limits, the countdown and its end, "Plus réservé" / "Plus disponible" and the subtotal; the empty bag; the header's count and label; `/fr/sac`; the API down; the focus, Escape, the panel without JavaScript (the icon goes to `/fr/sac`); English.
- **By hand:** at 1440, 1024, 820, 390 and 360; two browsers fighting for the last piece; a hold ending with the panel open; a real phone.

### Left to the builder

How the panel and the store are split into components; the exact placement of the count on the icon; how often the countdown redraws (once a second is enough).

### Open questions

- None blocking.

---

## 3. Shipped

- **Shipped on:** 2026-12-12 (branch `feature/bag`)
- **What changed from the design:**
  - **The panel and the page share one component** (`BagContents`), the empty bag included; a line's price is its price × its quantity, and the subtotal adds the lines.
  - **The empty panel shows "Ton sac" alone,** as in the design's empty bag, without "0 pièce".
  - **The quick size buttons show above the hoodie's line,** which these cards put over the photo (the design's shop puts it under), and only with a mouse, above 720px wide, where the card shows its sizes: on a touch screen a tap on the photo would land on a size it can't see. A refusal shows under the card.
  - **A size refused as `taken` on the hoodie page** is crossed out and unchosen at once, and the reason shows in the "Choisis ta taille." line.
  - **Found while building, now tested:** two shop page tests failed most runs (an existing weakness): the router reports cancelled navigations too, so a quick series of filter changes let one test's navigation land in the next. The tests now wait for a navigation that succeeded.
  - **Found by hand, now tested:** the bag icon opened the panel and also went to `/fr/sac` behind it; it is now a link of its own that only opens the panel (without JavaScript it still goes to the page).
  - **Found in the final review, now tested:** a double press added two pieces (one piece is added at a time now); the bag's requests gave up after 2.5 seconds, as the pages' do, so a slow phone could be told "La boutique ne répond pas" while the shop had kept the piece, and a second try took another (they now wait 10 seconds, and the bag is read again after any change that got no answer); a browser refusing its storage lost the bag at once (it now keeps it in the page's memory); a refusal after pressing the phone's bar was written off screen (the bar shows it too); a line's link changed the page under the open panel (the panel now closes); choosing another size while the shop answered crossed out the new size instead of the one refused.
- **Checked by hand** on a separate copy (a throwaway database filled by `pnpm db:seed` with stand-in photos, the store built apart from the running development server) at 1440, 1024, 820, 390 and 360: adding from the hoodie page and from a shop card's quick sizes, the panel and `/fr/sac`, − / + / Retirer and the subtotal, the countdown, a hold ending with the panel open ("Ta réservation est terminée." and "Plus réservé"), a hold taken up again on the next add, two browsers (two addresses, so two bags) fighting for the last piece ("Cette taille vient d'être prise." and the size crossed out at once), the holder's own size not crossed out though the server draws it sold out, the empty bag, the header's count on a phone. A real phone is left to the owner.
- **Left for later** (found in the final review, small or rare):
  - **Before the first drop:** check the limit of 60 holds per address per 10 minutes against mobile carriers, which put many phones behind one address (to settle with "Going live", with `trust proxy`); load-test adding to the bag (the database pool, the transactions' time limits, re-locking pieces already held, one update per line); an index on `BagLine(heldUntil)`; let browsers keep the `X-Bag` preflight's answer (CORS `maxAge`).
  - **The countdown** can end and come back when a bag mixes a line held 30 minutes already with a newer one (send each line's own end, or read the bag when the countdown reaches zero).
  - **The customer's own held pieces** aren't added back to the cards' "Épuisé" label, nor to the shop's size and "available" filters and its sold-out-last order; on the hoodie page a stale "held" state is trusted without its end.
  - **Two requests at once on one bag** (an add and a raise) lock in a different order and can fail (the bag is read again); an "unavailable" line offers only Retirer, not "−"; two windows side by side don't read the bag again on focus; the panel's message isn't cleared on opening, and a 404 on a change reads "La boutique ne répond pas".
  - **In Safari,** giving the focus back after closing the panel relies on the browser (close the dialog before focusing).
  - **Tests to add:** many bags racing for one piece; a line of another bag (404); refusals when raising; own holds on a card.
- **The owner's own database** gets the bag's tables at the next `pnpm db:migrate`.
- **Modules:** [api-bag](../modules/api-bag.md), [web-bag](../modules/web-bag.md), [api-store](../modules/api-store.md), [schemas](../modules/schemas.md), [web-hoodie](../modules/web-hoodie.md), [web-shop](../modules/web-shop.md)
