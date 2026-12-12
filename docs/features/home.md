# Home page

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-12

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The store's first page, at `/fr/` and `/en/`: it shows what TUNIVIBE is, the current drop and its hoodies, and when the next drop comes out. It runs by itself from what the team enters in the dashboard.

### Why

Most visitors arrive from an Instagram post, on a phone. In a few seconds they must understand the brand, see the hoodies they can buy now, and either open one or know when to come back. The home page is also where a drop feels like an event: the countdown, the film, the lines on the hoodies.

### Who uses it

Customers, mostly young (15 to 28), mostly on a phone, mostly in French. The team never edits this page: it follows the hoodies and the drops.

### User stories

- As a *customer*, I want to see the current drop's hoodies right away, so that I can open one.
- As a *customer*, I want to know when the next drop comes out, so that I come back on time.
- As a *customer*, I want to read the lines some hoodies carry, because that is what makes TUNIVIBE different.
- As a *team member*, I want the home page to change by itself when a drop comes out, so that nobody has to edit it at 18:00.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - The home page as approved by the owner on 2026-12-11: the preview [Aperçu 2 : accueil TUNIVIBE](https://claude.ai/artifact/X1ikn7yU4H5uBb2SMBr6j4), version `1797022820-7c52` (private to the owner's account). It is the reference for every look and motion value; this document says how the real page gets its content and how it behaves.
  - The band that announces the next drop, above the header, on every store page.
  - The store's first public API route, which gives the page what it shows, through the one rule of [drops](drops.md#which-hoodies-are-on-sale).
  - On a computer, a tablet, a phone held either way, with reduced motion, and without JavaScript.
- **Not in this feature:**
  - The pages its links open: Nouveau drop, Homme, Femme, the hoodie page, Notre histoire, the help pages. They keep their placeholders until their own features. The hoodie page's address is decided here (see [Addresses](#addresses)), so the links are right from the start.
  - Changing the home page's own photos, film and texts from the dashboard (Phase 4). Until then they live in the store's code, like the help and story texts ([roadmap](../roadmap.md)).
  - The newsletter sign-up (Phase 4), search (Phase 4), accounts (Phase 2), card payment (Phase 3).
  - A sound button for the film: the stand-in film has none. It is added with the first real film that has sound (see [The film](#the-film)).
- **It would be a failure if:**
  - a hoodie that isn't on sale (a draft, or in a drop that isn't out) could be seen or found in the page, its data or its source;
  - the live store showed stock photos or a stock film as if they were TUNIVIBE's own;
  - the countdown were wrong because the visitor's clock is wrong;
  - the page were slow on a phone on mobile data, because the film or every photo loaded at once;
  - the motion made someone sick, or hid content from someone who can't scroll smoothly.

### Approaches

Choices made with the owner:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| The look (2026-12-08) | A page redrawn by Claude, or the design's own home page | **The design's page,** with stand-in photos: the redrawn one was "way too far from the design". |
| Improvements (2026-12-08 to 11) | Polish the design's sections, or enhance the structure and motion too | **Enhance it:** the owner asked for "cinematic effects", "attractive and simple & beautiful". Three sections were added (the film, the street photos, the close-up), then a critique and a polish pass. |
| The next drop (2026-12-08) | A band above the header, or the whole first screen | **The band:** the hoodies on sale stay in front while people wait. |
| The first screen at launch (2026-12-11) | Wait for the owner's photo; a first screen without a photo until then; the drop's first hoodie on the disk | **Without a photo until then.** The store can open without a photo shoot. When the photo comes, it replaces this version without changing the rest. |

How it is built *(my calls)*:

| Question | Options | Chosen, and why |
|----------|---------|-----------------|
| Where the page gets its content | Rendered on the server with the data (Nuxt), or a static page that asks for the data in the browser | **On the server:** the first screen arrives complete, search engines read it, and nothing flashes in. The browser only asks again when a countdown reaches zero. |
| The motion | Port the preview's own code, or use a motion library (GSAP, Motion) | **Port the preview's code** into small Vue composables. It is short, already tuned, and runs on `transform`, `opacity` and `clip-path` only; a library would add weight for nothing the page needs. |
| The brand's own photos and film | In the store's code, or sent from the dashboard | **In the code** until Phase 4, like the help texts. A section whose media isn't there yet is simply not shown (see [What the page shows](#what-the-page-shows)). |

### What the page shows

From top to bottom, with where each part's content comes from. "Brand media" means files the owner gives (photos, film) and their texts, kept in the store's code.

| # | Part | Content | Shown when |
|---|------|---------|-----------|
| 0 | The band, above the header (every page) | The next announced drop | A drop is announced and its time hasn't come |
| 1 | The header | As today; clear over the first screen | Always |
| 2 | The first screen | Without a photo: a line from a hoodie on the disk. With the brand's photo: as in the preview | Always |
| 3 | The sentence | Fixed text | Always |
| 4 | The drop | The current drop and its first four hoodies on sale | A drop is shown, or hoodies without a drop are on sale |
| 5 | The lines (burgundy) | Up to three hoodies on sale that carry a line | At least one |
| 6 | Homme / Femme | A hoodie photo on each side, or the brand's two photos | Always |
| 7 | The film | Brand media | The film is given |
| 8 | Vu dans la rue | Brand media: photos of customers | At least four photos are given |
| 9 | De près | Brand media: one large photo of one hoodie, and that hoodie's name and price | The photo is given and its hoodie is on sale |
| 10 | Bon à savoir | Payment, delivery, returns | Always |
| 11 | Notre histoire | Fixed text, and a brand photo if given | Always |
| 12 | The footer | The next drop, or the about line, then the links and the giant logo | Always |

```
┌ Drop 002 · Vendredi 18 décembre à 18:00          9 j 04 h 11 min 56 s ┐ band (burgundy)
│ Nouveau drop  Homme  Femme  Notre histoire   TUNIVIBE      FR EN [sac] │ header, clear
│                         ╭───────────╮                                 │
│                       ╭─┤ [la phrase│ d'un hoodie] ├╮   ← bone label   │ first screen
│                         ╰───────────╯   dark disk on burgundy         │ (no photo)
│ LE STREETWEAR DE TUNISIE.                                             │
│ Des hoodies pour homme et femme.                                      │
│ [Voir le drop 001]  Notre histoire                                    │
└───────────────────────────────────────────────────────────────────────┘
  Streetwear tunisien,                      (the page slides over it)
  avec ou sans [mots.]          Certains hoodies portent…
  Drop 001 · [sentence]                              Voir tout le drop
  [card][card][card][card]
  ▓▓ lines (pinned) ▓▓ · Homme | Femme · Le (disk) film · Vu dans la rue
  · De près (pinned) · Bon à savoir · Notre histoire · footer
```

### The band

- **Which drop:** the announced drop that comes out next, among those whose time hasn't come ([drops](drops.md): "When several drops are announced, the store shows the next one to come out"). A drop in "En attente" (its time passed with nothing online) is never announced.
- **On a computer:** "**Drop 002**  Vendredi 18 décembre à 18:00" on the left, the time left on the right ("9 j 04 h 11 min 56 s"). **On a phone:** "**Drop 002**  Ven. 18 déc. à 18:00" and, under it, the time left. Tunisian time, always ([drops](drops.md#rules-edge-cases-and-errors)).
- **On every store page** that exists today. The checkout, when it is built, won't have it *(my call: nothing should pull someone out of an order)*. That rule goes in the checkout's design.
- **The time left counts from the API's clock, not the visitor's:** the API sends its own `now` with the drop, and the page keeps the difference. A phone set five minutes late still reaches zero at 18:00 in Tunis.
- **At zero:** the band says "Drop 002 est sorti." with a link "Voir le drop" to the home page's drop. On the home page, the page also asks the API again, at 0, 5, 15, 30 and 60 seconds, until the drop it shows changes, and then shows the new drop **without reloading**: the band leaves, the drop row, the lines and the first screen's line change. If the drop didn't come out (nothing was online), the band leaves and the page stays as it was.
- The countdown isn't read aloud every second: the band is a labelled region ("Prochain drop"), and its text is read when reached.

### The first screen

**Without a photo** (until the owner gives one, as chosen on 2026-12-11; seen in the preview at `#sans-photo`):

- Burgundy, with a dark brown disk and a thin bone ring, set where the preview's disk is, a little smaller so it never touches the title.
- **On the disk, a line on a bone label,** tilted 5°, in Sedgwick Ave: the line of the first hoodie on sale that carries one, in the order of [The lines](#the-lines). It changes by itself with each drop. With no line on sale, the disk stays empty. The label is decoration (`aria-hidden`); the same line is read in The lines.
- The title "Le streetwear de Tunisie.", "Des hoodies pour homme et femme.", the button and the link, as in the preview.

**With the brand's photo** (when the owner gives it): the preview's three layers: the street, the burgundy disk and its ring, and the person cut out in front. The owner gives one photo; the cut-out is made from it. The line label isn't shown on this version.

Both versions:

- **The button** "Voir le drop 001" (the shown drop's name) goes down to the drop row. With no drop shown but hoodies on sale: "Voir les hoodies". With nothing on sale: no button, only "Notre histoire".
- **On load,** the disk grows, the title rises, the rest follows (the preview's timings). **With a mouse,** the layers drift with the pointer. **While scrolling,** the first screen steps back and the page slides over it.

### The sentence

"Streetwear tunisien, / avec ou sans mots." on two lines on a computer, four on a phone; the words darken while scrolling and "mots." gets the dark label. Then: "Certains hoodies portent les mots de la rue et de la scène rap. D'autres n'en portent aucun." Fixed text (see [Texts](#texts)).

### The drop

- **The title** is the drop's name ("Drop 001"), with its sentence under it (English if the page is in English and the team wrote one, otherwise French). "Voir tout le drop" opens the Nouveau drop page.
- **Which drop:** the one the store shows ([drops](drops.md): the last that came out and still has a hoodie "En ligne").
- **The cards:** the drop's first four hoodies on sale, in the drop's order: the ones the dashboard marks "Accueil". With fewer than four, the cards keep their width and the row is shorter.
- **A card:** the main photo (the first photo of the first colour); on a computer, pointing at it shows the second photo of that colour, if there is one. The line on the brand's dark label ([brand](../brand.md#signature-details); the preview's bone label only suited its dark stand-in photos, *my call*). The name, the price ("89 TND", "89,500 TND"; in English "89 TND", "89.500 TND", so nobody reads eighty-nine thousand, *my call*; the shop, the hoodie page, the bag and the checkout will write prices the same way), and a dot per colour (read as "Couleurs : noir, blanc"). A hoodie with no stock left shows "Épuisé" on its photo and stays in the row ([drops](drops.md): "Épuisé" once the drop is out). The whole card opens the hoodie page.
- **No drop shown, but hoodies without a drop on sale:** the title is "Nouveautés", without a sentence or "Voir tout", and the four hoodies seen most recently by customers are shown.
- **On a phone:** a row to swipe. Photos open from the bottom once, as they come into view.

### The lines

- **Which hoodies:** up to three hoodies on sale that carry a line: those of the shown drop first, in its order, then the others, the most recently seen first.
- **Each one:** its main photo on one side; the line very large, written left to right; "D'où elle vient" under it (nothing when empty); "Voir ce hoodie". The title "Certains hoodies portent une phrase." stays.
- **Two or three:** the section is pinned while they pass one by one, with a bar per line that can be clicked. **One:** not pinned, no bars. **None:** the section isn't shown.
- Lines are up to 80 characters ([hoodies](hoodies.md)): the size of the line shrinks with its length so the longest fits the phone's screen.

### Homme / Femme

- **The photos:** "Homme" uses the main photo of the first hoodie on sale for men, then for everyone ("Mixte"), in the order of The lines; "Femme" the same for women. A side never shows the same hoodie as the other. A side with no hoodie is dark brown with only its word. When the owner gives two photos of their own, they replace these.
- "Choisis ton camp" on the burgundy disk, on the seam; the side you point at widens (computer). On a phone the two halves are stacked and fit one screen.
- The sides open the Homme and Femme pages.

### The film

- **Shown when the owner gives a film:** a wide cut (16:9) and an upright cut (9:16) for screens taller than wide, each with its first image as a poster, MP4 (H.264), up to about 5 MB each, without sound for now. The preview's film is a stand-in made from free clips (Mixkit's free licence) and is never shipped.
- "Le" and "film" on each side of the disk; while scrolling, the disk opens on the whole screen and pushes the words away, then the cinema bars, the subtitle and the controls appear: "[Une phrase du film, en sous-titre]" and "[Qui la dit]", "Voir le drop 001" (when a drop is shown) and "Pause" / "Lire le film".
- **It plays** muted, in a loop, only while on screen. Once the visitor pauses it, it stays paused. It isn't loaded until the section is near. On a phone that asks to save data (`Save-Data`), and with reduced motion, it doesn't start by itself: the poster shows with "Lire le film".
- **Sound,** when a real film has some: a "Son" button next to "Pause", off at first *(left for the film that needs it; the code says whether a film has sound)*.

### Vu dans la rue

- **Shown when the owner gives at least four photos** of customers wearing TUNIVIBE, posted on Instagram, with each person's agreement (the owner asks it). Up to eight.
- "Vu dans la rue", "Tague-nous, tu finiras peut-être ici." and the Instagram account (plain text while it is a placeholder, a link once known, as in the footer).
- **On a computer** the section is pinned and the strip of photos travels sideways while the page goes by, so every photo is seen; **on a phone** it is a row to swipe. The photos aren't links.

### De près

- **Shown when the owner gives** one large photo of one hoodie (at least 2,200 pixels tall), which hoodie it is, the two points the camera goes to (the hood, the fabric), and a short text for each, **and when that hoodie is on sale.** Its name and price come from the API, so they are always right.
- Pinned: the camera goes from the whole hoodie to the hood, then to the fabric. "De près" with "[Nom], [prix]", then "La capuche" and "Le tissu" with their texts. "Voir ce hoodie" stays at the bottom.

### Bon à savoir, Notre histoire, the footer

- **Bon à savoir** comes right after De près: "Paiement à la livraison / Tu paies quand ton colis arrive.", "Livraison en Tunisie / [En combien de jours, à quel prix]", "Retours / [Combien de jours]". The two placeholders are filled when the owner decides; when the Settings feature exists, the delivery line reads its prices and times.
- **Notre histoire:** the brand photo if given, otherwise dark brown. "[Une phrase : pourquoi TUNIVIBE a commencé]", "[Deux ou trois phrases…]", "Lire notre histoire". The photo settles slowly while it comes in.
- **The footer:** while a drop is announced, its first column shows that drop: "Drop 002", "Vendredi 18 décembre à 18:00", the time left, and "Voir le drop 001" (the shown drop; without one, no button). Otherwise it shows the about line, as today. Then the columns, the legal line, and the giant logo rising letter by letter. On every page, like the band.

### The header

- **On the home page,** it is clear with bone text over the first screen, and bone once the page reaches it (as in the preview).
- **On every page,** it slides away while the page scrolls down and comes back as soon as it scrolls up, or when something in it gets the keyboard's focus *(my call: the film and the pinned sections get the whole screen, and the shop's pages will want the same)*. It never hides while the phone menu is open.
- The phone menu's icon becomes a cross while it is open.

### Texts

The store's texts, in `apps/web/i18n/locales/` (French and English). Hoodie names and lines stay in French ([D-015](../decisions.md#d-015--hoodie-texts-are-written-in-french-only)); drop sentences use their English version when there is one. Brand media texts (the film's subtitle, De près) live next to their files, in both languages.

| Where | French | English |
|-------|--------|---------|
| Band | Prochain drop (label) · Drop 002 est sorti. · Voir le drop | Next drop · Drop 002 is out. · See the drop |
| First screen | Le streetwear de Tunisie. · Des hoodies pour homme et femme. · Voir le drop 001 · Voir les hoodies · Notre histoire | Streetwear from Tunisia. · Hoodies for men and women. · See drop 001 · See the hoodies · Our story |
| Sentence | Streetwear tunisien, avec ou sans mots. · Certains hoodies portent les mots de la rue et de la scène rap. D'autres n'en portent aucun. | Tunisian streetwear, with words or without. · Some hoodies carry the words of the street and the rap scene. Others carry none. |
| Drop | Voir tout le drop · Nouveautés · Épuisé · Couleurs : … | See the whole drop · New in · Sold out · Colours: … |
| Lines | Certains hoodies portent une phrase. · Voir ce hoodie · Phrase 1 sur 3 | Some hoodies carry a line. · See this hoodie · Line 1 of 3 |
| Sides | Homme · Femme · Voir les hoodies homme · Voir les hoodies femme · Choisis ton camp | Men · Women · See men's hoodies · See women's hoodies · Pick your side |
| Film | Le film · Voir le drop 001 · Pause · Lire le film · Son | The film · See drop 001 · Pause · Play the film · Sound |
| Street | Vu dans la rue · Tague-nous, tu finiras peut-être ici. | Seen on the street · Tag us and you might end up here. |
| Close-up | De près · La capuche · Le tissu · Voir ce hoodie | Up close · The hood · The fabric · See this hoodie |
| Good to know | Paiement à la livraison · Tu paies quand ton colis arrive. · Livraison en Tunisie · Retours | Pay on delivery · You pay when your parcel arrives. · Delivery in Tunisia · Returns |
| Story | Notre histoire · Lire notre histoire | Our story · Read our story |

Dates: "Vendredi 18 décembre à 18:00" / "Friday 18 December at 18:00"; short: "Ven. 18 déc. à 18:00" / "Fri 18 Dec at 18:00". Time left: "9 j 04 h 11 min 56 s" / "9 d 04 h 11 min 56 s".

### Addresses

- The hoodie page will be at `/fr/hoodie/<slug>` and `/en/hoodie/<slug>` (the hoodie's address, given the first time it goes online, [hoodies](hoodies.md)), *my call*: short, the same word in both languages. Since the [hoodie page](hoodie-page.md) feature, every such address shows the hoodie, or "Ce hoodie n'est pas en vente." (404) for one that isn't on sale.
- "Voir le drop" and the drop's title go to the Nouveau drop page; the home page's own buttons go down to the drop row (`#drop`).

### Data

No new table. The brand media and their settings live in the store's code: `apps/web/public/home/` for the files, and one typed file, `apps/web/app/home/media.ts`, that says which media exist (the first screen's photos, the sides' photos, the film and its cuts, whether it has sound, the street photos, the close-up's photo, hoodie and camera points, the story photo). A missing entry hides its section or uses its fallback.

### API

The store's first public routes, under `/api/store`. No sign-in, read only, and every hoodie goes through `onSale(now)` ([drops](drops.md#which-hoodies-are-on-sale)). The `near` query is checked with a Zod schema, the answers are typed in `@tunivibe/schemas`, and they are never cached (`Cache-Control: no-store`), so a release is seen at once.

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| GET | `/api/store/next-drop` | Anyone | The next announced drop (name, sentences, moment) and the API's `now`. For the band and the footer, on every page |
| GET | `/api/store/home` | Anyone | Everything the home page shows, and `now` |

`/api/store/home` answers:

- `now`;
- `shown`: the drop the store shows (name, its French and English sentences) with its first four hoodies on sale, or `null`;
- `latest`: when `shown` is `null`, the four hoodies on sale seen most recently;
- `next`: the next announced drop (name, sentences, moment), never its hoodies;
- `lines`: up to three hoodies on sale with a line (slug, name, line, where it comes from, main photo);
- `sides`: for `men` and `women`, one main photo or `null`;
- `near`: when the page asks with `?near=<slug>`, that hoodie's name and price if it is on sale, otherwise `null`.

A **hoodie card** is: slug, name, price in millimes, line, its colours (French and English names, hex), its main and second photos (id, width, height), and `soldOut`. Photos are served at `/api/photos/<id>-<480|960|1600>.webp` ([api-photos](../modules/api-photos.md)), so the page gives `srcset` and the width and height to avoid layout jumps.

"Seen most recently" is `firstSeen` ([drops](drops.md#data)), not `firstLiveAt` alone, so a drop that came out without anyone saving it orders correctly.

### Web store

- `pages/index.vue` asks `/api/store/home` on the server, then places the sections, one component each, in `app/components/home/`.
- The band and the footer's next drop: one component in the layout, fed by `/api/store/next-drop` on the server, shared with the footer.
- Composables: the scroll scenes (where a pinned section is, and a value that follows it smoothly, as in the preview), the API's clock, the countdown.
- The motion and its values come from the preview; the builder reads it with the artifact tools.
- Images: `srcset` from the three photo sizes, `loading="lazy"` except the first screen's, `fetchpriority="high"` on the first screen's photo once there is one.
- The page's title and description in each language, and a sharing image (`og:image`): the drop's first hoodie's main photo, or the first screen's brand photo once given.

### Rules, edge cases and errors

- **Nothing on sale** (before the first drop): the first screen without a line and without its button, the sentence, Homme / Femme with words only, Bon à savoir, Notre histoire, the footer. The band if a drop is announced. No empty section is ever shown.
- **A drop in "En attente":** the store keeps showing the previous drop ([drops](drops.md)); the band doesn't announce it.
- **A hoodie becomes a draft or is deleted while someone has the page open:** its card stays until the next visit; its page then says it doesn't exist (hoodie page feature).
- **The API can't be reached:** the page is shown without the parts that need it (the first screen without a line, the sentence, Bon à savoir, Notre histoire, the footer), never an error page. The band and the footer's drop are left out.
- **The visitor's clock is wrong:** see [The band](#the-band).
- **A page open for days:** the countdown stays right (it is computed each second from the API's clock), and at zero it asks again.
- **Long texts:** a 60-character drop name and an 80-character hoodie name wrap without overflowing; an 80-character line fits on a 360px phone.
- **Reduced motion:** nothing is pinned or moved by the scroll; every section is shown in its final state; the film doesn't start by itself; the title and photos simply appear.
- **Without JavaScript:** the page rendered by the server is complete and readable in its final state; only the motion and the countdown's seconds are missing.
- **Small screens held sideways** (height under 540px): the smaller sizes of the preview, so the pinned sections' buttons stay on screen.
- **Weight:** before scrolling, the first screen loads the fonts and, once there is one, its photo (at most about 250 KB). Everything else loads as it comes near.
- **Keyboard:** every link and button can be reached and shows the focus outline; the header comes back when it gets the focus; the steps of The lines are buttons with names ("Phrase 1 sur 3").

### Security and permissions

- The routes are public and read only. They show only what customers can buy (`onSale`), and of the next drop only what the team chose to announce: never its hoodies, their names, photos or addresses.
- The near request (`?near=<slug>`) answers `null` for a hoodie that isn't on sale, exactly as for one that doesn't exist, so it can't be used to discover hidden hoodies.
- No personal data. The customers' photos in Vu dans la rue are shown only with their agreement.

### Testing

- **API, with a chosen moment:** a hoodie in a drop that isn't out (before, at and after its minute) appears nowhere: not in `shown`, `latest`, `lines`, `sides` or `near`; a draft appears nowhere; `next` has only its announced fields; the next of several announced drops; a drop "En attente" isn't announced; the order of `shown`, `lines` and `latest`; four, three and zero hoodies; `soldOut`; a side that doesn't repeat the other; English sentences; `no-store`.
- **Store, components:** each section in each of its states (no drop, one to four hoodies, no line, one line, three lines, sold out, nothing on sale, English, no brand media); the band and the footer with a fake clock and a server clock five minutes off; at zero, the new drop shown without reloading, and the band leaving when nothing came out; the header hiding and coming back, also on focus; reduced motion.
- **Store, end to end:** `/fr/` and `/en/` with seeded hoodies and drops; the name of a hidden hoodie isn't anywhere in the page's HTML or data.
- **By hand:** a drop planned two minutes ahead, watched as it comes out on the home page; the four sections that wait for media, with the stand-ins on a developer's computer (see [Before going live](#before-going-live)); at 1440, 1920, 820, 390 and 360 wide, and a phone held sideways; on a real iPhone (Safari's moving bars, the film); with reduced motion; on a slow phone connection.

### Before going live

These go in the "Before going live" lists of [architecture.md](../architecture.md), with the others:

- The texts in [brackets]: the story, the delivery and returns facts, the Instagram account, the about line, and each drop's sentence (in the dashboard).
- The preview's stand-in photos and film are never shipped. The brand media are added when the owner gives them: the first screen's photo, the two sides, the film's two cuts, the customers' photos (with their agreement), the close-up, the story photo. Each section appears by itself once its media is there.

**While the media aren't there** *(my call)*: the stand-ins are never committed, so neither the dev site nor the live site can show them. A developer keeps them in a local folder that git ignores (`apps/web/public/home/` holds only what the owner gave), and the tests use tiny files of their own. The four sections that wait for media are checked by hand on a developer's computer, and on a real phone that opens it on the same network. The owner has already seen and approved them in the preview.

### Left to the builder

How the sections share the scroll scenes; the exact sizes between the preview's breakpoints; the `srcset` sizes; how the band and the footer share one request; the order of the retries after zero, within the times above.

### Open questions

- None blocking.

---

## 3. Shipped

- **Shipped on:** 2026-12-11 (branch `feature/home`)
- **What changed from the design:**
  - **The preview's source is kept** next to the plan, [2026-12-11-home-preview.html](../plans/2026-12-11-home-preview.html), so the look and motion values don't depend on the published preview.
  - **At zero the footer's block says the drop is out too,** like the band. The footer's "Voir le drop 001" button is drawn in the browser only: on the server the footer is drawn before the page says which drop it shows.
  - **The header steps aside only past 80px from the top,** on every page.
  - **"Épuisé"** is a bone tag in the error colour at the top left of the card's photo.
  - **With reduced motion, the lines' bars switch the line in place,** since nothing is pinned.
  - **Without JavaScript, the film shows its poster in the disk,** and its subtitle stays hidden.
  - **The footer's first column is twice as wide** on a computer, so the next drop's date fits on one line.
  - **Found in the final review, now tested:** a failed request during the release's tries emptied the page (it now keeps what it shows); a page opened after zero didn't try again, so the band stayed on "est sorti"; with the band showing, the phone menu covered its own close button; a slow API held every page (the store now gives up after 2.5 seconds); the lines broke if a refresh brought fewer of them; every animated section worked on every scroll, even far from the screen. **Checked in a browser:** a 60-character drop name now wraps in its buttons instead of widening the page; the keyboard's focus outline is bone on the dark and burgundy grounds; FR / EN are bone over the first screen.
- **Checked by hand** on a separate copy (its own database, the preview's stand-ins in an uncommitted local folder), at computer and phone size: every section, the film loading only when near and the upright cut on a phone, the header clear over the first screen, and a drop planned a few minutes ahead coming out on the open page.
- **Found later, with the [shop](shop.md), now tested:** after the server drew the page, a failed try at the release still emptied it (the last good answer was kept only in the browser's own requests); the page now falls back on its own answer. The hoodie card is shared with the shop.
- **Modules:** [api-store](../modules/api-store.md), [web-home](../modules/web-home.md), [web-frame](../modules/web-frame.md), [schemas](../modules/schemas.md), [ui](../modules/ui.md)
