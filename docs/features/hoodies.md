# Hoodies

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-08

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

From the dashboard, the team adds the hoodies, edits them, and keeps their stock: name, price, line, photos and stock for each colour and size, and whether customers can see them.

### Why

Nothing can be sold before the hoodies are in the platform. The shop, the hoodie page, the drops, the bag and the orders all read what the team enters here.

### Who uses it

Team members, at a computer or on a phone: before a drop, to enter its hoodies; then from time to time, to correct a text, change a price or update the stock.

### User stories

- As a *team member*, I want to save an unfinished hoodie as a draft, so that I can complete it when the photos are ready.
- As a *team member*, I want each colour to have its own photos, so that customers see the colour they choose.
- As a *team member*, I want to type how many pieces are left to sell in each size and colour, so that the shop never sells what we don't have.
- As a *team member*, I want to see which sizes are running low, so that I know what is about to sell out.
- As a *team member*, I want to take a hoodie off the shop without deleting it.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The **Hoodies** page: the list, with a search and filters.
  - One page to add and edit a hoodie, on a computer and on a phone.
  - Photos: sent from the page, made smaller, kept on our own server ([D-018](../decisions.md#d-018--how-the-platform-runs-on-the-server)).
  - A shared list of colours, which the team extends from the hoodie page.
  - A stock number that a sale at the same moment can't spoil.
- **Not in this feature:**
  - The pages customers see, and the design's "See it on the shop" button: they come with the shop and the hoodie page.
  - Drops: the design's drop field, column and filter come with the Drops feature.
  - Orders lowering the stock: that comes with the checkout. This feature prepares it (see [Stock](#stock)).
  - A history of stock changes, barcodes and SKUs, a price per size or colour, and promotions.
  - Cropping or retouching photos in the dashboard.
- **It would be a failure if** a customer could order a piece that doesn't exist because of how stock is edited, or if adding a hoodie took so long that the team kept it in a spreadsheet.

### Approaches

Choices made with the owner on 2026-12-06:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| Photos | One set per hoodie (the design), or one set per colour | **Per colour:** the customer sees the colour they order. Someone has to photograph every colour. |
| Men or women | One or the other (the design), or also both | **Homme, Femme or Mixte:** a hoodie with the same cut for everyone is entered once and has one stock. |
| Stock | Type the number (the design), or record what comes in and goes out | **Type the number:** quick, and it suits drops. It keeps no history; one can be added later. |

### How it works

**The list** (`/hoodies`, as in the design's `Admin-products-light` and `Admin-products-phone-light`)

```
Hoodies                                             [+ Ajouter un hoodie]
[🔍 Nom ou phrase]   [Homme, femme et mixte ▾]   [Tous les statuts ▾]

Hoodie                     Pour     Prix       Stock par taille       Statut
[photo] [Nom]              Mixte    00 TND     S 18  M 17  L 9  XL 5  ● En ligne    Modifier
        (la phrase)
[photo] [Nom]              Femme    00 TND     S 4   M 2   L 6  XL 0  ○ Brouillon   Modifier
        Sans phrase
```

- The newest hoodie first, 20 per page, with "Précédent" and "Suivant".
- The search looks in the name and the line, and ignores capitals and accents. It keeps its text and filters in the address, so going back from a hoodie finds the same list.
- **Pour:** Homme, Femme or Mixte, exactly as entered. **Statut:** En ligne, Brouillon or Épuisé.
- **Photo:** the main photo, or an empty sand rectangle. **Phrase:** its label, or "Sans phrase".
- **Stock by size:** the total over all colours. A size is in the warning colour when at least one colour has 3 pieces or fewer left, and crossed out in the error colour when every colour is at 0. Under the list: "Orange : il reste 3 pièces ou moins dans au moins une couleur. Barré : épuisé."
- **Épuisé** is not set by the team: an online hoodie whose stock is 0 everywhere shows it instead of "En ligne".
- **No hoodie yet:** "Aucun hoodie pour l'instant. Ajoute le premier : tu peux l'enregistrer en brouillon et le compléter plus tard." with the button. **No result:** "Aucun hoodie ne correspond à ta recherche." with "Effacer la recherche".
- **On a phone:** one card per hoodie (photo, name, status, line, stock by size), the search, the "Ajouter" button, and the two filters under the search.

**Adding and editing** (`/hoodies/nouveau` and `/hoodies/<id>`, from the design's `Admin-product-light`, with photos per colour)

```
Hoodies / [Nom]
[Nom du hoodie]   ○ Brouillon                                    [Enregistrer]
┌ L'essentiel ────────────────────────────────┐  ┌ Statut ───────────────┐
│ Nom            Prix en TND                  │  │ ( ) En ligne          │
│ Pour   [Homme] [Femme] [Mixte]              │  │ (•) Brouillon         │
│ Tailles  [XS] [S] [M] [L] [XL] [XXL]        │  └───────────────────────┘
├ Ce hoodie porte une phrase            (on) ─┤  ┌ Sur la boutique ──────┐
│ La phrase imprimée     D'où elle vient      │  │ the shop's card,      │
│ the label, as on the shop                   │  │ updated while typing  │
├ Couleurs, photos et stock  [+ Ajouter…] ────┤  └───────────────────────┘
│ ● Noir                             Retirer  │  Supprimer ce hoodie
│   [photo][photo][photo][+ Photos]           │
│   S 12   M 8   L 2   XL 5                   │
│ ○ Blanc                            Retirer  │
│   …                                         │
├ Les textes ─────────────────────────────────┤
│ En bref · Description et tissu              │
│ Taille et coupe · Entretien                 │
└─────────────────────────────────────────────┘
```

- **One button, "Enregistrer", saves everything:** texts, price, sizes, colours, photos, stock and status. On success: "Modifications enregistrées." in the success colour. Leaving the page with unsaved changes asks "Quitter sans enregistrer ?".
- **A new hoodie** starts as a draft, for "Mixte", in sizes S, M, L and XL, without a line. Once saved, the page becomes that hoodie's page.
- **L'essentiel:** the price accepts `89`, `89,5` or `89,500`.
- **Tailles:** XS, S, M, L, XL and XXL, switched on or off for the whole hoodie. Switching off a size that still has stock asks first: "La taille XL a encore 5 pièces. La retirer quand même ?"
- **The line:** switched off, its fields disappear. "D'où elle vient" is optional. The label is previewed as it will look on the shop.
- **Couleurs, photos et stock:** see the next two parts. "Retirer" on a colour asks first when it has photos or stock. Colours can be reordered: the first photo of the first colour is the main photo, marked "Principale", used on the shop's card and in the list.
- **Les textes** are in French only ([D-015](../decisions.md#d-015--hoodie-texts-are-written-in-french-only)) and fill the store's hoodie page: "En bref" under the price; "Description et tissu", "Taille et coupe" and "Entretien" in its folded sections. The design's form only had one description.
- **Statut:** "En ligne" or "Brouillon". Under it, for a hoodie that has been online: "En ligne depuis le 6 décembre 2026." (the first time).
- **Supprimer ce hoodie** asks: "Supprimer [Nom] ? Ses photos et son stock seront effacés. C'est définitif." then goes back to the list.
- **On a phone:** one column, in the same order, with the status after the texts; "Enregistrer" stays visible in a bar above the bottom bar.

**What a hoodie needs to be online.** A draft only needs a name. Choosing "En ligne" needs all of this, checked by the page and by the API; each missing piece is explained next to its field, and the page goes to the first one:

| Needed | Message |
|--------|---------|
| A name | Indique un nom. |
| A price above 0 | Indique un prix, par exemple 89 ou 89,500. |
| "En bref" | Écris une ou deux phrases. |
| The line, if the switch is on | Écris la phrase, ou désactive l'option. (also in a draft) |
| At least one size | Choisis au moins une taille. |
| At least one colour | Ajoute au moins une couleur. |
| At least one photo in every colour | Ajoute au moins une photo en [Blanc]. |

A hoodie can go online with a stock of 0: it shows as sold out. Saving an online hoodie that no longer has all of this is refused; the team switches it to "Brouillon" or completes it.

### Colours

- The colours are a **shared list**, because customers will filter the shop by colour: each has a French name, an English name (the store's filter is in both languages) *(my call)* and the colour itself, shown as a round swatch.
- "Ajouter une couleur" opens a panel with every shared colour (those already on the hoodie are marked and can't be added twice) and "Nouvelle couleur" (Nom en français, Nom en anglais, Couleur). The list starts empty: the design's black, white and grey are samples.
- In the same panel, "Modifier" corrects a colour (it changes on every hoodie), and "Supprimer" removes one that no hoodie uses.

### Photos

- **Sending:** by choosing files or dropping them on the colour, several at once, with the progress shown. A photo that fails says why and doesn't stop the others.
- **Accepted:** JPEG, PNG and WebP, up to 15 MB and 50 megapixels, at least 800px wide; up to 8 per colour. iPhone photos (HEIC) are turned into JPEG by Safari when the page asks for JPEG first, so the file field accepts `image/jpeg,image/png,image/webp` in that order. A HEIC file sent from another browser is refused: "Ce format n'est pas accepté. Envoie la photo en JPEG, PNG ou WebP."
- **What the API does** with each photo: checks that it really is an image, turns it the right way up, removes its hidden data (such as where it was taken), and writes WebP files 480, 960 and 1600px wide (never enlarged), plus one at most 2400px wide, kept for later needs and not served.
- **Shown** in 3:4 on sand, filling the frame from the centre. The card's preview shows the result, so the team sees a bad framing at once.
- **Order:** dragging with the mouse or the finger. Each photo also has a small menu, for the keyboard and for screen readers: Avancer, Reculer, Mettre en premier, Supprimer.
- **Saved with the rest:** a photo is sent as soon as it is chosen, but it belongs to the hoodie only after "Enregistrer". Photos sent and never saved are deleted after 24 hours; photos removed from a hoodie are deleted when it is saved.
- **The text for screen readers** on the store is made from the hoodie: "[Nom], [couleur], photo 2" *(my call)*.

### Stock

- **The number is the pieces left to sell,** as in the [glossary](../glossary.md) *(my call)*: a piece that a customer has ordered is no longer counted, even if it is still on the shelf. Under the numbers, the page says: "Pièces encore à vendre. Ne compte pas celles qui sont déjà commandées. 0 : la taille est épuisée." When orders exist, the Orders feature shows next to each number the pieces ordered but not sent yet ("+ 3 à envoyer"), so that the two together match a count of the shelf.
- A whole number from 0 to 9,999 for each colour and size. 3 or fewer: the warning colour and "Stock faible". 0: the error colour and "Épuisé". The limit of 3 is one constant in the shared package.
- **Only the numbers that changed are sent,** each with the number the page showed when it was opened or last refreshed (`was`) and the new one (`now`). A colour or size that is new has no `was`; one that is removed has no `now`. The API applies a change only if the stock is still `was`. Removing a colour or a size therefore never erases pieces that a colleague has just entered.
- **If a sale or another team member changed a number meanwhile,** nothing is saved. The page shows the current number next to the field: "Le stock a changé : il en reste 7 en Noir, M. Vérifie ton nombre, puis enregistre à nouveau." The team's other changes stay in the page. For a removal, the colour or size comes back with its current number and the same message.
- The checkout will lower the stock in the database with the same kind of condition (only if enough is left). The database itself refuses a stock below 0.

### Saving, precisely

These rules make a save safe when two people work at once, or when a phone loses its connection:

- **Version.** Each hoodie has a version number. It covers everything except the stock numbers: a save that changes a text, the price, the status, the sizes, the colours or the photos raises it; a save that changes only stock numbers, or a sale, doesn't. A save made from an older version is refused: "Quelqu'un a modifié ce hoodie pendant ce temps. Recharge la page pour voir sa version ; tes changements non enregistrés seront perdus." with "Recharger". So correcting a stock number never costs a colleague their text.
- **Removing then adding back is an undo.** A colour removed and added again before saving comes back with its photos and its numbers, and so does a size switched off and on. In what the page sends, a colour is identified by its id in the shared list, which appears once per hoodie.
- **A lost answer.** The page chooses the id of a new hoodie, and gives every save its own `saveId`; the hoodie remembers the last 10, so a colleague's save in between doesn't hide it. The same save received twice is applied once and answered the same way. If the answer to a save never arrives, the page first reads the hoodie again before the next try: if its own `saveId` is among them, the save had worked, and the page continues from there with whatever was typed since. Nobody gets a duplicate, or a message about their own change.
- **Something that no longer exists.** A photo cleaned up after 24 hours, or a shared colour that a colleague deleted: nothing is saved, the missing item is marked, and the rest stays in the page. "Cette photo n'est plus disponible. Retire-la et ajoute-la à nouveau." / "Cette couleur a été supprimée de la liste. Retire-la ou crée-la à nouveau."
- **The order of the checks:** the input itself, including what an online hoodie needs; the hoodie still exists; the same `saveId` again; the photos and colours still exist; the version; then the stock numbers. All in one database transaction: everything is saved, or nothing.

### Data

New Prisma models, each field with a `///` comment ([database.md](../database.md) is regenerated). The names follow the [glossary](../glossary.md):

- **`Product`:** `id` (chosen by the page that creates it), `name` (1 to 80 characters), `slug` (unique, empty until the first time online), `priceMillimes` (whole number, empty in a draft), `audience` (`men`, `women`, `unisex`), `status` (`draft`, `live`), `line` (up to 80 characters, empty without a line), `lineSource` (up to 120), `summary` ("En bref", up to 200), `description` (up to 2,000), `fit` and `care` (up to 1,000 each), `sizes` (list of `Size`), `searchText` (name and line without capitals or accents), `version`, `recentSaveIds`, `firstLiveAt`, `createdAt`, `updatedAt`.
- **`Colour`:** `id`, `nameFr` (up to 30 characters), `nameKey` (the French name without capitals or accents, unique), `nameEn` (up to 30), `hex`, `createdAt`.
- **`ProductColour`:** `id`, `productId`, `colourId`, `position`; a colour appears once per hoodie.
- **`Variant`:** `id`, `productColourId`, `size` (`xs`, `s`, `m`, `l`, `xl`, `xxl`), `stock` (never below 0, checked by the database); one per colour and size. No `sku` for now.
- **`Photo`:** `id` (also the start of its file names), `productColourId` (empty until the hoodie is saved), `position`, `width`, `height`, `createdAt`.

Deleting a hoodie deletes its colours, variants and photos, and then the photo files. Removing a colour or a size deletes its variants. Orders will keep their own copy of the name, colour, size and price, so they never depend on what is deleted here; the Orders feature also adds the agreed rule that a hoodie somebody ordered can't be deleted, only switched to "Brouillon".

**`slug`**, for the store's addresses ([D-016](../decisions.md#d-016--store-addresses-per-language-fr-and-en)): made from the name the first time the hoodie goes online ("Été à La Marsa" → `ete-a-la-marsa`, then `-2` if it is taken), and never changed after that, so links that customers shared keep working *(my call)*.

### API

Everything under `/api/admin` needs a signed-in team member ([Team sign-in](team-sign-in.md)). Bodies are checked with Zod schemas in `@tunivibe/schemas`, which the form uses too.

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/admin/products` | Team | The list: `search`, `audience`, `status` (`live`, `draft`, `soldOut`), `page`. Returns the hoodies and the total |
| POST | `/api/admin/products` | Team | Creates a hoodie, with the id chosen by the page |
| GET | `/api/admin/products/:id` | Team | One hoodie, with its colours, photos and stock |
| PUT | `/api/admin/products/:id` | Team | Saves the whole page at once: everything or nothing |
| DELETE | `/api/admin/products/:id` | Team | Deletes a hoodie |
| POST | `/api/admin/photos` | Team | Receives one photo, returns its id, size and addresses |
| GET | `/api/admin/colours` | Team | The shared colours, and how many hoodies use each |
| POST, PUT, DELETE | `/api/admin/colours`, `/api/admin/colours/:id` | Team | Adds, corrects or removes a colour |
| GET | `/api/photos/:file` | Anyone | A photo file, kept by browsers for a year (a file never changes) |

- **Errors:** 400 with the list of fields for invalid input; 404 for a hoodie that no longer exists ("Ce hoodie n'existe plus."); 409 with a `reason` for a save that came too late (`changed`), a stock that moved (`stock`, with the current numbers), a photo or colour that no longer exists (`missing`, with which ones), a colour that is used (`used`) or a colour name already taken (`taken`); 413 and 415 for a photo that is too big or not accepted.
- **POST and PUT** take the same body: the `saveId`, the texts and choices, the colours in order with their photo ids in order, and the list of stock changes (colour, size, `was`, `now`). POST adds the `id`, PUT the `version`.
- The address of a photo is built from `API_PUBLIC_URL`, so the store and the dashboard show the same file.

### Dashboard

- New pages in place of the empty Hoodies section: the list and the form. Routes: `/hoodies`, `/hoodies/nouveau`, `/hoodies/:id`.
- The form is made of small parts, one per block, so that Drops and Settings can reuse the fields: text field, text area, price field, choice buttons, switch, status choice, message, confirmation window, side panel.
- The line's label (`TvTape`) and the shop's card go into `@tunivibe/ui`: the store will use the same ones, so the preview is always right.
- New icons from the design's set: add, search and a small menu.

### Configuration

| App | Variable | Meaning | Local value |
|-----|----------|---------|-------------|
| API | `PHOTOS_DIR` | The folder where photos are kept | `./storage/photos` (not committed) |
| API | `API_PUBLIC_URL` | The API's own address, for the addresses of photos | `http://localhost:4000` |

On the server, `PHOTOS_DIR` is a folder outside the API's container, so an update never erases it ("Going live").

### Rules, edge cases and errors

- Texts are saved without spaces at their ends. Two hoodies may have the same name.
- A photo already used by one hoodie can't be attached to another.
- If the connection drops while saving, the page says "L'enregistrement a échoué. Vérifie ta connexion et réessaie." and keeps everything typed.
- If the sign-in ends while the form is open, the dashboard goes to the sign-in page as it does today, and what wasn't saved is lost *(my call: the sign-in lasts 30 days, so this is rare)*.
- If a photo file is missing on the server, its sand background shows instead.
- A wrong page number in the list's address shows the last page.

### Security and permissions

- Every team member can do everything here; roles come in Phase 4.
- Photos of drafts are public files with names that can't be guessed. Nothing lists them.
- The API trusts neither the file's name nor the type the browser announces: it opens the image to know what it is, and gives the file its own name.

### Testing

- **Shared rules:** prices (`89`, `89,5`, `89,500`, `89.5`, `0`, `-1`, `abc`, more than 3 decimals), what a draft and an online hoodie need, the limits of each text.
- **API, end to end** (test database and a temporary photo folder): create a draft with only a name; refuse to go online when something is missing; save everything or nothing; two saves from the same version; a stock-only save that leaves a colleague's text save possible; a stock that moved between opening and saving; a stock changed in one size and a sale in another; a colour removed while a colleague adds stock to it; the same save received twice, for a new and an existing hoodie; a photo or colour that no longer exists; the slug and its `-2`; the slug staying after a rename; photos turned upright, without hidden data, in the right sizes; a text file renamed `.jpg`; a photo that is too big; unsaved photos deleted after 24 hours; photo files deleted with their hoodie; a used colour that can't be removed; search without accents; every route closed without signing in.
- **Dashboard:** the list, its filters and its empty states; the form's messages; only changed stock numbers sent; the "stock a changé" message keeping the other changes; a colour removed and added back with its photos and numbers; the next try after a lost answer; the question before leaving; the photo menu with the keyboard.
- **By hand:** the whole flow on a computer and on a real iPhone, with a photo from its library and one taken on the spot.

### Left to the builder

The library for dragging photos (it must work with a finger), how the form's state is organised, the quality setting of the WebP files, and the exact layout between the design's computer and phone sizes.

### Open questions

- The French word for "line" in the dashboard is "phrase" until the owner prefers another.
- Which sizes and colours the first hoodies will have ([vision](../vision.md#the-hoodies)). Nothing here depends on it.

---

## 3. Shipped

- **Shipped on:** 2026-12-07 (branch `feature/hoodies`)
- **What changed from the design:**
  - While a photo is being sent, its place says "Envoi…", without a percentage.
  - Photos are prepared one at a time on the server, so that several large ones don't fill its memory.
  - Colours are put in order with "Monter" and "Descendre"; photos by dragging or from their menu.
  - A colour created from the panel is also added to the open hoodie.
  - On a computer, the title and "Enregistrer" stay visible while scrolling.
  - After a save, the numbers that weren't touched take their current value, so that the next save can't undo a sale.
  - If a colleague changed the hoodie after a save whose answer was lost, the page says so instead of going on.
  - The words that the design left open: "Il manque encore quelque chose : regarde les champs en rouge.", the explanation of each refused photo, and "Retirer [couleur] ? Ses photos et son stock seront effacés à l'enregistrement."
  - Found by hand: the photo menu takes the focus, so that Escape and a click elsewhere close it in every browser; the browser tab keeps the name of the page when leaving is refused; refused files are forgotten after a save; on a phone, four sizes and three photos fit on a row.
  - Found in the final review, now tested: after a save whose answer was lost, the page never overwrites a colleague's text (also when only stock numbers were sent), and a number retyped since is compared with the one the page showed, so a sale in between is noticed. "Recharger" works on a hoodie that was just created. A photo being sent can be cancelled, and the page gives up after 3 minutes for a photo and 30 seconds for a save. A full or unreachable photo folder is no longer reported as a damaged photo, and photos with a harmless mistake in their file are accepted.
  - The review's ten small findings, fixed too: signing out asks before losing unsaved changes; a first save that arrives very late is recognised as our own; a hoodie can be deleted while a colleague saves it; the search box follows the address; the photo menu stays on the screen at every width; the focus stays on a colour after moving it; the page goes to a photo or colour that no longer exists; a stock above 9,999 says the maximum; a long name takes one line in the top bar; a colour that a colleague has just added appears in the panel.
- **Checked by hand** on a separate copy (its own database and photo folder), at computer and phone size: everything except a real iPhone, which is still to do by the owner.
- **Changed since by [drops](drops.md):** the shown status "Prêt", the drop of each hoodie in the list and on its page, and "En ligne depuis le…", which is now the first time customers could see the hoodie.
- **Modules:** [api-hoodies](../modules/api-hoodies.md), [api-photos](../modules/api-photos.md), [dashboard-hoodies](../modules/dashboard-hoodies.md), [schemas](../modules/schemas.md), [ui](../modules/ui.md)
