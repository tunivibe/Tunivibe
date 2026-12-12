# Hoodie page

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-12

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The page of one hoodie, at `/fr/hoodie/<slug>` and `/en/hoodie/<slug>`: its photos in each colour, its line, price and texts, the choice of colour and size, and "Ajouter au sac", as in the design's `Product-v2-light` and `Product-phone-light`.

### Why

Every card of the home page and the shop opens this page; until now it shows a placeholder. It is where a customer decides: they see the hoodie in the colour they want, check their size is left, and read what it is made of. The bag, the checkout and the first sale come after it.

### Who uses it

Customers, mostly on a phone: from the cards, from "Voir ce hoodie" on the home page, and from links shared on Instagram.

### User stories

- As a *customer*, I want to see the hoodie in the colour I chose in the shop, so that I know what I'm ordering.
- As a *customer*, I want to see which sizes are left in that colour.
- As a *customer*, I want to read the fabric, the fit and how to wash it.
- As a *customer*, I want to send a friend a link to the hoodie in a colour.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The hoodie page as in the design: photos, name, line, price, "En bref", colour, sizes, the size guide link, "Ajouter au sac", the delivery and returns lines, the folded sections, "Tu aimeras aussi", and on a phone the bar at the bottom.
  - One public API route that gives a hoodie on sale, through the one rule of [drops](drops.md#which-hoodies-are-on-sale).
  - A real "page not found" (status 404) for an address that isn't a hoodie on sale.
- **Not in this feature:**
  - **Putting the hoodie in the bag** *(owner's choice: the page alone, the bag right after)*: "Ajouter au sac" is on the page and checks a size is chosen; the [Bag](../roadmap.md) feature makes it add. The quick size buttons on the "Tu aimeras aussi" cards also come with the bag.
  - Reviews and "Lire les avis" (Phase 4), card payment (Phase 3): the page says only "Paiement à la livraison".
  - The size guide's content: the link opens the help page `/fr/aide/guide-des-tailles`, a placeholder until the help pages.
  - The store's general "page not found" (with the help pages): until then the hoodie page draws its own.
- **It would be a failure if:** a hoodie that isn't on sale could be seen at its address, or its texts, photos or stock reached the page; the page showed a colour's photo with another colour's sizes; a sold-out size could be chosen; the page jumped or flickered while choosing a colour or a size on a phone.

### Approaches

Choices made with the owner on 2026-12-12:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| What "Ajouter au sac" does | The page alone, the button working with the bag right after; or the page and the bag together | **The page alone:** smaller, one feature at a time as the roadmap orders them, and nothing is live before "Going live" anyway. |
| The rest of the page | As proposed: the calls below | **Approved as proposed** ("Looks right"). |

How it is built *(my calls)*:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| Where the page's data comes from | Its own route, one hoodie with its texts, every photo and "Tu aimeras aussi"; or the shop's list | **Its own route:** the shop's list has neither the texts nor every photo, and would send every hoodie to show one. |
| How the page is drawn | Like the home page and the shop: rendered by the store's server from the API | **The same:** the page arrives complete, in the colour of its address. |
| "Page not found" | The store's error page; or the hoodie page's own state | **Its own state, with the status 404,** until the store's "page not found" (help pages): Nuxt's default error page is in English and off the brand. |

### How it works

```
Accueil / Homme / Hoodie Sable
┌────────────────────────┐   Hoodie Sable
│                        │   ┌Ma phrase à moi┐
│        photo 1         │   La rue
│                        │   89,500 TND
├───────────┬────────────┤   Un hoodie en coton… (En bref)
│  photo 2  │  photo 3   │   Couleur : Camel           (●) (●)
└───────────┴────────────┘   Taille              Guide des tailles
                              [S] [M] [L̶] [XL]
                              Une taille barrée est épuisée.
                              [        Ajouter au sac        ]
                              Paiement à la livraison
                              [Livraison…] · [Retours…]
                              ▾ Description et tissu
                              ▸ Taille et coupe
                              ▸ Livraison et retours
                              ▸ Entretien
Tu aimeras aussi
[card] [card] [card] [card]
```

**The top** (as in the design): the path "Accueil / Homme / Hoodie Sable": Homme for a men's hoodie, Femme for a women's, both ("Homme · Femme") for a Mixte one *(my call: it is under both doors, [D-025](../decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock))*.

**The photos** (as in the design): every photo of the chosen colour, in its order: the first across the column, then two side by side; a fourth and fifth go on in pairs *(my call)*. On a computer the details column stays in view while the photos scroll; on a phone the photos come first, one under the other. A colour without a photo shows the photo ground.

**The details** (as in the design): the name (the big title), the line on its label and where it comes from (when the hoodie has a line), the price, "En bref" (the hoodie's summary).

**The colour** *(my call)*:

- "Couleur : Camel" and one round swatch per colour, in the hoodie's order; the chosen one is ringed. The colour's name is the swatch's label.
- **The page opens on the colour of its address** (`?colour=camel`, the shared colour's key, as the shop's cards link), when the hoodie has it; otherwise on the first colour with a piece left in any size; otherwise on the first colour.
- **Choosing a colour** swaps the photos and the sizes, keeps the chosen size when that colour has a piece in it (otherwise the size is unchosen), and writes the colour in the address (`router.replace`), so a shared link or the language switch keeps it.
- **The swatches don't move under the finger:** on a phone the photos are above them, and two colours can have a different number of photos; the page keeps the swatches where they were on screen when the colour changes *(my call)*.
- **The swatches are buttons of a GET form** (`name="colour"`): with JavaScript they change the colour in place; without it, each opens its colour's address *(my call)*.

**The size** (as in the design):

- "Taille", the link "Guide des tailles", then one button per size the hoodie comes in, from XS to XXL. A size with no piece left in the chosen colour is crossed out and can't be chosen, "Une taille barrée est épuisée." under them (only when one is crossed out).
- No size is chosen when the page opens *(my call: the customer picks it; a size chosen for them is a size they didn't check)*.
- The sizes are buttons that say whether they are pressed (`aria-pressed`); a crossed-out one is disabled and read as "XL, épuisé".

**"Ajouter au sac"** (as in the design; adding comes with the bag):

- Without a size: the message "Choisis ta taille." under the sizes, and the focus moves to the first size left.
- With a size: nothing more in this feature; the Bag feature adds the hoodie there.
- When the chosen colour has nothing left in any size: the button says "Épuisé dans cette couleur" and is disabled; when no colour has anything left: "Épuisé".

**Under the button** *(my call: the same facts as the home page's "Bon à savoir", [home](home.md))*: "Paiement à la livraison", then the delivery and returns lines, still the placeholders `[En combien de jours, à quel prix]` and `[Combien de jours]` until the owner gives them (or the Settings feature).

**The folded sections** (as in the design: native `<details>`, the first open): "Description et tissu" (the description), "Taille et coupe" (the fit), "Livraison et retours" (the delivery and returns placeholders, and links to the help pages "Livraison" and "Retours"), "Entretien" (the care). A section without text isn't shown *(my call)*. The hoodie's texts are in French only ([D-015](../decisions.md#d-015--hoodie-texts-are-written-in-french-only)): on the English page they stay French, marked `lang="fr"`.

**"Tu aimeras aussi"** *(my call)*: up to 4 hoodies on sale, never this one, and only hoodies its own shop page would show: for a men's hoodie, men's and Mixte ones; for a women's, women's and Mixte; for a Mixte one, all. Among those: first the other hoodies of its drop (when it is in the drop the store shows), then the others, the most recently seen first; hoodies with a piece left before sold-out ones, across the whole list (as in the shop). Fewer than 4: the row is shorter, never filled with the other audience's hoodies; none: the part isn't shown. The cards are the shop's (`HoodieCard`, with their sizes and "Nouveau").

**On a phone, the bar at the bottom** (as in the design): once the customer has scrolled past "Ajouter au sac" (not while it is still below the photos), a bar stays at the bottom with the colour and size ("Camel, taille M", or "Camel" alone), the price and the button; it does what the page's button does. It leaves when the page's button is back on screen, and never shows without JavaScript.

**Not on sale** (an unknown address, a draft, a hoodie of a drop not out yet): the status 404, the title "Ce hoodie n'est pas en vente.", and links to Homme and Femme. It says nothing more, so a hoodie announced but not out can't be guessed at its address.

**For Google and sharing** *(my call)*: the title "Hoodie Sable · TUNIVIBE", the description from "En bref", the first photo of the colour shown, and the hoodie's data for search engines (schema.org `Product`: name, photo, "En bref", the brand, the price in TND, and in stock or sold out in the colour shown). The page's address for search engines is the hoodie's, without the colour.

### Texts

| French | English |
|--------|---------|
| Accueil / Homme · Femme | Home / Men · Women |
| Couleur : Camel | Colour: Camel |
| Taille · Guide des tailles · Une taille barrée est épuisée. · XL, épuisé | Size · Size guide · A crossed-out size is sold out. · XL, sold out |
| Ajouter au sac · Choisis ta taille. · Épuisé dans cette couleur · Épuisé | Add to bag · Choose your size. · Sold out in this colour · Sold out |
| Paiement à la livraison · [En combien de jours, à quel prix] · [Combien de jours] | Pay on delivery · [How many days, at what price] · [How many days] |
| Description et tissu · Taille et coupe · Livraison et retours · Entretien · Livraison · Retours | Description and fabric · Size and fit · Delivery and returns · Care · Delivery · Returns |
| Tu aimeras aussi | You may also like |
| Camel, taille M | Camel, size M |
| Ce hoodie n'est pas en vente. | This hoodie isn't on sale. |

The placeholders are the home page's ([home](home.md), "Bon à savoir"); filling them fills both pages.

### Data

No new table.

### API

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/store/hoodies/:slug` | Anyone | The hoodie on sale at that address, with its colours and "Tu aimeras aussi"; 404 otherwise |

- Public, read only, `Cache-Control: no-store`, the hoodie through `onSale(now)` (a draft, a hoodie of a drop not out, an unknown address: 404, the same answer for all three). The slug is checked (1 to 120 characters).
- **The answer:** `now`; `hoodie`: `slug`, `name`, `priceMillimes`, `line`, `lineSource`, `audience`, `summary`, `description`, `fit`, `care`, and `colours`: each colour in the hoodie's order with its `key`, French and English names, hex, **every photo** in order, and its `sizes` (every size the hoodie comes in, with whether that colour has a piece left); `alsoLike`: up to 4 hoodies, as the shop's answer gives them.
- Never the hoodie's stock numbers, only "a piece left or not"; never its drafts' fields or its drop's hoodies not out.

### Web store

- `pages/hoodie/[slug].vue` replaces its placeholder with the page; the address `/fr/hoodie/<slug>` doesn't change.
- The 404 status is set on the server's answer (`setResponseStatus`), and the page draws its own "not on sale" state.

### Rules, edge cases and errors

- **The colour of the address** that the hoodie doesn't have (or a colour key nobody has): ignored, the page opens as without it.
- **The API can't be reached** (a network error, or longer than the store's 2.5 seconds): "La boutique ne répond pas pour l'instant. Réessaie dans un moment." with "Réessayer", as in the shop; never "pas en vente", which would be untrue, and never an error page. An answer 404 (or 400, for an address too long to be a hoodie's) is "not on sale".
- **A hoodie that goes off sale while its page is open** (the team puts it back to draft): the page stays as it is until it is reloaded; the bag will check again before ordering.
- **Long texts:** an 80-character name wraps in the title; an 80-character line wraps on its label; long texts in the folded sections keep their line breaks. Nothing widens a 360px screen.
- **Reduced motion:** no animation beyond the instant changes; the phone's bar appears without sliding.
- **Without JavaScript:** the page drawn by the server shows the colour of its address; the colour buttons open that colour's address; the sizes show which are left; the folded sections open (native); the bar at the bottom isn't shown.
- **Keyboard and screen readers:** the colours and sizes are real buttons with their names; the chosen ones say so; the message "Choisis ta taille." is read when it appears.

### Security and permissions

- Public and read only. Only a hoodie on sale, and of it only what the store shows.

### Testing

- **API:** a hoodie on sale with every field, its colours in order, every photo in order, sizes per colour; a draft, a hoodie of a drop not out (even announced) and an unknown address: all the same 404; a sold-out hoodie of an ended drop: shown; "Tu aimeras aussi": only the audiences its shop page shows (a women's hoodie of the drop never under a men's hoodie), its drop first, then the most recently seen, in stock before sold out across the list, never itself, never a hidden hoodie, at most 4, shorter rather than filled; `no-store`.
- **Store, components:** the path for men, women and Mixte; the colour from the address, ignored when unknown, the first in stock otherwise; choosing a colour swaps photos and sizes, keeps or unchooses the size, and writes the address; a crossed-out size can't be chosen; "Choisis ta taille." and the focus; "Épuisé dans cette couleur" and "Épuisé"; a section without text left out; French texts marked on the English page; "Tu aimeras aussi" hidden when empty; the phone's bar; not on sale; the API down; English.
- **End to end:** `/fr/hoodie/<slug>?colour=noir` drawn by the server in black, with the 404 for a hoodie not on sale, the title and the search engines' data.
- **By hand:** at 1440, 1024, 820, 390 and 360; a real phone; from a shop card in a colour to the page and back.

### Left to the builder

How the page is split into components; the exact widths between the design's breakpoints; how the phone's bar watches the page's button (an `IntersectionObserver` is enough).

### Open questions

- None blocking. The delivery and returns facts are the owner's to give, for this page and the home page.

---

## 3. Shipped

- **Shipped on:** 2026-12-12 (branch `feature/hoodie-page`)
- **What changed from the design:**
  - **The colours are boxes with their swatch and name,** under the title "Couleur", as in the design's screens, rather than round swatches under "Couleur : Camel".
  - **"Paiement à la livraison" has the design's banknote icon,** now `cash` in the shared icons; the delivery and returns lines have theirs.
  - **The photos' descriptions** read "Sweat Noir en noir, photo 1 sur 3", and the gallery is labelled "Photos".
  - **On a phone the page keeps 81px at its bottom,** so the bar never covers the end of the footer.
  - **Found while building, now tested:** on a phone, choosing a colour with fewer photos made the colour buttons jump under the finger; the page now measures them before the change.
  - **Found in the final review, now tested:** while the shop didn't answer, the browser tab said "Ce hoodie n'est pas en vente." (it now says "TUNIVIBE"); after the language switch then Back into another colour, a size crossed out in that colour could stay chosen; the search engines' data would have named the server's own address behind the live site's proxy (it now uses the store's address, as the canonical link); "Choisis ta taille." moved "Ajouter au sac" when it appeared and went (its line now keeps its height), and it stayed under a colour that has nothing left.
- **Checked by hand** on a separate copy (a throwaway database filled by `pnpm db:seed` with stand-in photos, the store built apart from the running development server) at 1440, 1024, 820, 390 and 360: "Ajouter au sac" without a size, the colour changing photos, sizes and the address while keeping the size, the colour buttons staying put, the phone's bar, a hoodie not on sale (404), a sold-out one, the 80-character name and line, and from a shop card filtered by a colour to the page and back.
- **Modules:** [web-hoodie](../modules/web-hoodie.md), [api-store](../modules/api-store.md), [schemas](../modules/schemas.md), [ui](../modules/ui.md), [web-shop](../modules/web-shop.md)
