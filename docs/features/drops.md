# Drops

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-08

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

From the dashboard, the team prepares a drop: a group of hoodies that come out together, by themselves, at a chosen day and hour.

### Why

TUNIVIBE sells in drops. The team needs to prepare everything calmly, and be sure that all the hoodies appear at the same moment, while it posts on Instagram.

### Who uses it

Team members, at a computer or on a phone: in the days before a release, to choose the hoodies and the date; on the day itself, to check that everything is ready.

### User stories

- As a *team member*, I want to choose a day and an hour, so that the drop comes out without anyone pressing a button.
- As a *team member*, I want the hoodies of a drop to stay hidden until then, so that nobody buys them early.
- As a *team member*, I want to see which hoodies aren't ready, so that I can finish them in time.
- As a *team member*, I want to announce a drop before it comes out, so that visitors know when to come back.
- As a *team member*, I want to move the date if we are late.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The **Drops** page: the list of drops with their date and status.
  - One page to prepare and edit a drop: name, sentence, date and hour, announcement, hoodies in order.
  - One rule, in one place, that says which hoodies are on sale at a given moment. The dashboard uses it now; the store will use the same one.
  - In the Hoodies pages: the drop of each hoodie, a filter by drop, and the status "Prêt".
- **Not in this feature:**
  - What customers see: the home page, "Nouveau drop" and the announcement with its countdown come with the Home page and the Shop.
  - The design's "pieces sold" column: it comes with the orders.
  - The drop film and the e-mail sign-up (Phase 4).
  - Old drops as pages that customers can browse.
- **It would be a failure if** a hoodie could be bought before its release, if a drop didn't come out on time, or if a hoodie went on sale because someone was tidying up a drop.

### Approaches

Choices made with the owner on 2026-12-08:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| How a drop comes out | By itself at a chosen time, or with a button | **By itself:** everything is prepared in advance, and nobody has to be there. |
| When the next drop comes out | The hoodies left stay on sale, or disappear | **They stay on sale,** under Homme and Femme, until the last piece. Nothing is left in boxes by a rule. |
| Before the release | Announce the date, or keep it secret | **Announce it,** with a switch for each drop: its name, its sentence and the time left, never its hoodies. |

How it is built *(my call: the only approach that fits)*: whether a hoodie is on sale is **worked out from the clock** each time it is asked. A timer that switches the hoodies on at the right moment would miss the release if the server were restarting.

### How it works

**The list** (`/drops`, from the design's `Admin-drops-light`)

```
Drops                                                     [+ Prévoir un drop]
Drop                        Sortie               Hoodies          Statut
Drop 002                    Ven. 18 déc. 2026    4                ○ Prévu     Modifier
[Une phrase sur ce drop]    18:00                1 en brouillon   Annoncé
Drop 001                    Ven. 4 déc. 2026     6                ● En cours  Modifier
[Un drop plus ancien]       [Date]               5                ● Terminé   Modifier
```

- Drops without a date first, then the latest date first. All of them on one page: there are only a few a year.
- **No drop yet:** "Aucun drop pour l'instant. Prévois le premier : choisis ses hoodies, puis le jour et l'heure de sa sortie." with the button.
- **On a phone:** one card per drop.

**The statuses** are never typed; they follow from the date and the hoodies:

| Status | When | Shown as |
|--------|------|----------|
| Sans date | No date yet | dark ring |
| Prévu | Its time hasn't come. "Annoncé" is added under it when the announcement is on | info ring |
| En attente | Its time has passed, but none of its hoodies has been online since | warning dot |
| En cours | It is out, and it is the one the store shows | success dot |
| Terminé | It is out, and the store shows another one | line-coloured dot |

- **A drop comes out** at its time if at least one of its hoodies is "En ligne" *(my call)*. So a date that arrives with nothing ready never empties the home page: the previous drop stays, and the page says "L'heure est passée, mais aucun hoodie n'est en ligne. Mets-en un en ligne, ou choisis une autre date." Once a hoodie is put online, the drop comes out at that moment.
- **Once out, a drop stays out for good,** even if all its hoodies are later sold, drafted, removed or deleted: its date can't change and it can't be deleted.
- **The store shows the last drop that came out and still has a hoodie "En ligne"** *(my call)*. If the team pulls every hoodie of the current drop, for example because of a fault, the previous one comes back instead of an empty home page.

**Preparing a drop** (`/drops/nouveau` and `/drops/<id>`; the design has no such page, the owner approved this one)

```
Drops / Drop 002
Drop 002   ○ Prévu                                             [Enregistrer]
┌ L'essentiel ─────────────────────────────┐  ┌ La sortie ───────────────┐
│ Nom                                      │  │ Jour                     │
│ Une phrase sur ce drop · En anglais      │  │ Heure, en Tunisie        │
├ Les hoodies        [+ Ajouter des…] ─────┤  │ Vendredi 18 décembre à   │
│ ⚠ 1 hoodie est encore en brouillon…      │  │ 18:00, dans 10 jours.    │
│ [photo] [Nom]  Accueil   ● Prêt  Retirer │  ├ Annoncer ce drop    (on) ┤
│ [photo] [Nom]            ○ Brouillon …   │  └──────────────────────────┘
└──────────────────────────────────────────┘  Supprimer ce drop
```

- **One button, "Enregistrer",** saves everything, with the same messages and the same question before leaving as the [hoodie page](hoodies.md).
- **Nom:** required, for example "Drop 002"; two drops can't have the same name ("Un drop porte déjà ce nom."). **The sentence** is optional, up to 160 characters, in French and in English, because the home page is in both languages; without the English one, the French one is shown *(my call)*.
- **La sortie:** a day and an hour, always in Tunisian time, whatever the computer's own clock says. Choosing a day proposes 18:00. Under it, in words: "Vendredi 18 décembre à 18:00, dans 10 jours. Drop 001 se termine à ce moment."
- **Annoncer ce drop:** "La boutique montre son nom, sa phrase et le temps qu'il reste. Pas les hoodies." It needs a date ("Choisis d'abord une date."). When several drops are announced, the store shows the next one to come out.
- **Les hoodies:** in the order the store will use, changed by dragging or with "Monter" and "Descendre". Each shows its photo, name, line and state: "Prêt" (its own status is "En ligne"; that is also the word once the drop is out), "Sans stock" (the same, but with no piece at all, in the warning colour; "Épuisé" once the drop is out) or "Brouillon". The first four that are "En ligne" are marked "Accueil", whatever their stock. The name opens the hoodie.
- **Warnings** stay at the top of that block: "1 hoodie est encore en brouillon : il ne sortira pas avec le drop.", "Aucun hoodie n'est en ligne : le drop ne sortira pas.", and "2 hoodies n'ont pas de stock : ils sortiront épuisés." A missing stock warns but doesn't hold the drop back.
- **Ajouter des hoodies** opens a panel with a search: the hoodies without a drop, which can be chosen several at once, and the others marked "Dans Drop 001", which can't. A hoodie belongs to one drop at most: to move it, it is first removed from the other one.
- **Adding a hoodie that is already on sale** to a drop that isn't out asks first: "[Nom] est en vente. Il sera caché jusqu'à la sortie du drop." with "Ajouter quand même". The API checks it too: if a colleague put a hoodie on sale since it was chosen, the same question comes back when saving.
- **Adding an online hoodie to a drop "En attente"** asks first, because its time has passed: "Drop 002 sortira dès l'enregistrement, et Drop 001 se terminera." with "Sortir maintenant".
- **Once the drop is out,** its date can't be changed, and the fields say why: "Le drop est sorti : sa date ne change plus." Its name, sentence and hoodies still can. A ready hoodie added then is on sale at once, and the page says so.
- **On a phone:** one column; "La sortie" comes before the hoodies, because it is what the team checks on the day.

**Removing and deleting**

- **Removing a hoodie from a drop that isn't out** puts it back in "Brouillon" when saving; if it was "Prêt", the page asks first: "Retirer [Nom] ? Il repassera en brouillon, pour ne pas être en vente tout de suite."
- **Removing a hoodie from a drop that is out** leaves it on sale, without a drop. If it is the last one online in the drop the store shows, the page asks first: "C'est le dernier hoodie en ligne de Drop 002. La boutique montrera de nouveau Drop 001."
- **Supprimer ce drop** is possible as long as it isn't out: "Supprimer Drop 002 ? Ses hoodies sont gardés et repassent en brouillon." A drop that is out has no such button.

### Which hoodies are on sale

A hoodie is on sale at a given moment when its own status is "En ligne" and it has no drop, or its drop is out. This is written **once** in the API, with the moment as a parameter, and tested there. Everything else uses it: the dashboard's lists now, the shop, the hoodie page, the bag and the checkout later. The checkout must check it again when the order is placed.

**What changes in the Hoodies pages**

- **A new shown status, "Prêt":** the hoodie is "En ligne", but its drop hasn't come out. The list shows it instead of "En ligne" or "Épuisé", and the status filter has it too.
- **The list** gets a "Drop" column and a filter: all drops, each drop, "Sans drop".
- **The hoodie's page** has a "Drop" block: "Sort avec Drop 002, vendredi 18 décembre à 18:00." ("sans date pour l'instant" when there is none) or "Sorti avec Drop 001.", with a link, or "Aucun drop. Il est en vente dès qu'il est en ligne." The drop is chosen on the drop's page, not here, so that the order and the warnings are in one place *(my call; the design had a list to choose from here)*. Under "Statut", the note for "En ligne" becomes "Caché jusqu'à la sortie du drop." when that is the case. If the drop is "En attente", putting the hoodie online brings the drop out at once, so the note says "Drop 002 sortira dès l'enregistrement."
- **"En ligne depuis le…"** is the first time customers could see the hoodie. Until its drop is out, a hoodie "Prêt" has no such date.

### Data

New Prisma model, and two fields on `Product`, each with a `///` comment:

- **`Drop`:** `id` (chosen by the page), `name` (1 to 60 characters), `nameKey` (without capitals or accents, unique), `introFr` and `introEn` (the sentence, up to 160 characters each), `releaseAt` (a moment, empty without a date; unique: two drops can't come out at the same minute), `releasedAt`, `announced`, `version`, `recentSaveIds`, `createdAt`, `updatedAt`.
- **`Product.dropId`** (empty without a drop) and **`Product.dropPosition`**.

**`releasedAt` is the one thing that is remembered:** when the drop really came out. Nothing runs at the release, so it is written by the next change that touches the drop. A drop is out if `releasedAt` is set, **or** if its time has passed and one of its hoodies is "En ligne". Only the API can change that second condition, so every transaction that saves or deletes a drop or one of its hoodies does this:

1. Before changing anything: if the drop is already out but `releasedAt` is empty, set it to the planned time.
2. After the change: if the drop has just become out, set it to now.

Setting it also fills `firstLiveAt` of the drop's online hoodies that don't have one. From now on, a hoodie gets `firstLiveAt` only when customers can see it, not when it becomes "Prêt"; its address (`slug`) is still given when it is first put online. "En cours" goes by `releasedAt`, or by the planned time while it is empty.

No status is stored. Deleting a drop is done by the API in one transaction, with its hoodies put back in "Brouillon" first; the database refuses to delete a drop that still has hoodies.

### API

Everything needs a signed-in team member. Bodies are checked with Zod schemas in `@tunivibe/schemas`.

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/admin/drops` | Team | All drops, with their status, number of hoodies and number in draft |
| POST | `/api/admin/drops` | Team | Creates a drop, with the id chosen by the page |
| GET | `/api/admin/drops/:id` | Team | One drop, with its hoodies in order |
| PUT | `/api/admin/drops/:id` | Team | Saves the whole page at once: everything or nothing |
| DELETE | `/api/admin/drops/:id` | Team | Deletes a drop that isn't out |
| GET | `/api/admin/products` | Team | Gets `drop` (a drop's id, or `none`), and the status `ready` |

- **Saving** follows the rules of [hoodies](hoodies.md#saving-precisely): an id and a `saveId` chosen by the page, the last 10 remembered, a version, one transaction. The body is the fields, the list of hoodie ids in order, `out` (whether the drop was out when the page last read it), and `hides` (the hoodies on sale that the person agreed to hide).
- **409 reasons:** `changed` (someone else saved the drop), `taken` (the name), `sameTime` (another drop comes out at that minute: "Drop 003 sort déjà à cette heure."), `missing` (hoodies that were deleted), `elsewhere` (hoodies that a colleague has just put in another drop, with its name), `onSale` (hoodies on sale that would be hidden and aren't in `hides`), `out` (the drop came out while the page was open, so the changes no longer mean the same: "Le drop est sorti pendant ce temps. Vérifie tes changements, puis enregistre à nouveau."; also the answer to deleting a drop that is out). Nothing is saved, the rest of the page is kept.
- **A date must be in the future** when it is set or changed ("Choisis une date à venir."). A date that has passed may stay as it is while other things are saved.

### Rules, edge cases and errors

- **Every hoodie that leaves a drop that isn't out gets a higher version, even if it was already a draft,** whether it was removed or its drop deleted. Otherwise a colleague who has that hoodie's page open, believing it hidden until the release, would put it on sale at once by saving. Adding a hoodie to a drop, or changing its place, doesn't raise it.
- **The transaction locks the drop, then its hoodies,** old and new, always in the same order (by id). A hoodie's own save and deletion read which drop it is in, lock that drop, then the hoodie, and check that the drop is still the same: both sides take the drop first, so they never wait for each other. Two drops that take the same hoodie at the same moment: one wins, the other gets `elsewhere`.
- **The release can happen while a page is open or being saved.** The API decides with its own clock, once per save, whether the drop is out. If the page believed otherwise, the save is refused (`out`): a team member who pulls a faulty hoodie at 17:59 was promised a draft, and must not get a hoodie on sale instead.
- **A drop whose pieces are all sold** stays "En cours" until the next one comes out.
- **Deleting a hoodie** takes it out of its drop. An open drop page finds out when saving (`missing`).
- **Tunisian time** is always one hour ahead of UTC (no summer time since 2009). The conversion is written once, in the shared package.
- **After "Le drop est sorti pendant ce temps",** everything typed stays, except what can't be done any more: the date is the one of the release again, and the hoodies online that had been removed come back in the list, with a note: "Remis dans la liste : sans drop, il resterait en vente. Pour le cacher, mets-le en brouillon sur sa page." The same happens when the page finds out about the release another way, for example after a save whose answer was lost.
- **The time can also pass with nothing online while a page is open.** The drop's page then asks "Sortir maintenant" before the save that brings it out, and the hoodie's page says "L'heure de Drop 002 est passée : ce hoodie sera en vente dès l'enregistrement."
- The dashboard's clock texts ("dans 10 jours") follow the clock every few seconds; a drop's status is read when the page is opened and after each save.

### Security and permissions

- Every team member can do everything here; roles come in Phase 4.
- A hoodie that isn't on sale must not be reachable by customers in any way: the store's future routes use the one rule, never the hoodie's own status. Its photos keep names that can't be guessed.

### Testing

- **The rule, with a chosen moment:** no drop; a drop before, at and after its minute; a draft in a drop that is out; a drop without a date; statuses with three drops; a drop whose time has passed with nothing online, then a hoodie put online; a drop that is out and then loses every hoodie (still out, and the previous one shown).
- **Shared rules:** Tunisian day and hour to a moment and back, around midnight and on 31 December, on a computer set to another time zone; what each field needs.
- **API, end to end:** create, save, reorder; every 409 reason; a date in the past; a date that can't change once out; removing a ready hoodie, and one that is already a draft, from a planned drop, and deleting the drop: in draft, with a higher version, so that an older hoodie page can't put it on sale; removing one from a drop that is out; a save that believed the drop wasn't out; a hoodie put on sale by a colleague between choosing and saving; `releasedAt` and `firstLiveAt` after each kind of change; deleting a planned drop, and refusing to delete one that is out; two drops taking the same hoodie at once; the same save twice; a drop saved while one of its hoodies is being saved; the Hoodies list with its drop, filter and "Prêt"; every route closed without signing in.
- **Dashboard:** the list and its statuses; the form's messages; the questions before hiding, releasing, removing and deleting; the panel; the fields of a drop that is out; the hoodie page's "Drop" block.
- **By hand:** a drop planned two minutes ahead, watched as it comes out; on a computer and at phone size.

### Left to the builder

How the two pages share what they have in common (saving, a lost answer, leaving), rather than having it twice; the exact layout between the computer and phone sizes; whether the day and hour use the browser's own fields.

### Open questions

- None blocking. How the announcement and the live drop look in the store is designed with the Home page.

---

## 3. Shipped

- **Shipped on:** 2026-12-08 (branch `feature/drops`)
- **What changed from the design:**
  - **The words the design left open:** "Cette date est incomplète.", "Choisis aussi l'heure." and "Choisis aussi le jour."; "Tu peux choisir la date plus tard."; "Rien n'est enregistré : regarde ce qui est en rouge."; "Sorti vendredi 18 décembre à 18:00." once out, with the moment it really came out; "La boutique ne montrera plus de drop." when there is no previous one.
  - **The hoodie's page** has two more sentences: "L'heure de Drop 002 est passée. Il sortira dès qu'un de ses hoodies sera en ligne." (drop "En attente"), and "Dans Drop 001, déjà sorti." for a draft in a drop that is out.
  - **Without a date there are no warnings** about the release; each hoodie still shows its state. "Drop 001 se termine à ce moment." only appears when the new drop has something to bring out.
  - **The day and hour use the browser's own fields.** A half-typed date is noticed, and never saved as "no date".
  - **The panel** shows 20 hoodies at a time, with "Afficher plus".
  - **Both pages share their saving, lost answers and leaving** (`useSavedForm`, `SavedPage`). The hoodie page was measured before and after the move: the same at both sizes.
  - **Found on the way:** two saves that wait for each other are now both finished instead of one failing.
  - **Found in the final review, now tested:** around the minute of the release, the page could leave a hoodie on sale that it had promised to make a draft, or say that a postponed date was saved when the drop was out, if an answer had been lost just before; a page left open past the time said "caché" when saving brought the drop out; "En ligne depuis le…" was missing until somebody saved something in the drop. The two new rules above come from there.
- **Checked by hand** on a separate copy (its own database), at computer and phone size: a drop planned a few minutes ahead, that came out by itself while its page was open; one whose time passed with nothing online, then brought out from a hoodie's page; taking its last hoodie out; dragging; deleting a planned drop. Other time zones are covered by tests only.
- **Modules:** [api-drops](../modules/api-drops.md), [dashboard-drops](../modules/dashboard-drops.md), [api-hoodies](../modules/api-hoodies.md), [dashboard-hoodies](../modules/dashboard-hoodies.md), [schemas](../modules/schemas.md)
