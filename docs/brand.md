# Brand

> **Status:** Draft. The look and the voice come from [the design](#the-design). Parts marked *proposed* are still to confirm, and parts marked *to decide* are open.
> **Last updated:** 2026-12-13

How TUNIVIBE looks and speaks. We use it to design the web store and the dashboard, and to write product descriptions, emails and social posts.

## What we know so far

*From the founder's description in the [vision](vision.md).*

- **Name:** TUNIVIBE, written in capitals. The brand was first called 3AFSA (عفسة) ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)).
- **What it is:** a Tunisian streetwear brand.
- **The idea:** it puts the words of the street and the rap scene on hoodies. Some hoodies carry a line: a lyric, a punchline or a quote, sometimes deep, sometimes light. Others carry no line.
- **For:** young people aged 15 to 28 who want to wear what they feel.
- **Price:** mid-range.
- **Tagline:** none. The old one, *No blueprint, just 3afsa.*, was dropped with the old name.

## The design

Every screen of the web store and the dashboard, in a dark and a light version, for computers and phones: [TUNIVIBE Design](https://claude.ai/artifact/C2pwobDknMtdH6BtRCHDzJ) on claude.ai (private to the owner's account). Its `DESIGN.md` file holds the detailed rules: layout, components, motion.

The build follows the design, except in nine places that were decided differently:

| Topic | The design | What we build |
|-------|------------|---------------|
| The name in running text | "Tunivibe" (TUNIVIBE only in the logo) | TUNIVIBE everywhere ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)) |
| Store language | Opens in English, French behind the switch | Opens in French, English behind the switch |
| Hoodie texts | In English | In French only ([D-015](decisions.md#d-015--hoodie-texts-are-written-in-french-only)) |
| Dashboard language | English | French only ([D-020](decisions.md#d-020--the-dashboard-is-in-french-only)) |
| Default look | Dark, with a light version of every screen | Light; the dark version comes in Phase 4 ([D-017](decisions.md#d-017--the-light-version-is-the-default-look)) |
| Photos of a hoodie | One set for all its colours | One set per colour ([D-025](decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock)) |
| Who a hoodie is for | Men or women | Men, women or both ([D-025](decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock)) |
| A hoodie's drop | Chosen on the hoodie's page | Chosen on the drop's page, which the design didn't have ([D-026](decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)) |
| Colours | Two reds, black and bone | Crimson, bone and dark brown, with four status colours ([D-032](decisions.md#d-032--the-palette-is-mediterranean-crimson-on-bone)) |

Values in the design that are samples, not decisions: every `[PLACEHOLDER]`, the numbers, "Drop 001", the colours Black, White and Grey, the sizes S to XL, and the photos (stand-ins from Unsplash).

## Identity

### Story

- What does TUNIVIBE mean, and why this name? *(to decide)*
- How did the brand start? *(to decide)*

### Personality

Three to five words that describe TUNIVIBE. *(to decide)*

### Logo

- The word **TUNIVIBE** as live text in the Google font **Sedgwick Ave Display**, on one line. There is no image file.
- Typed in capitals in the page, never made capital by styling. In this font the capital I has a dot, so the logo reads "TUNiViBE": that is intended.
- **One colour only:** dark brown on bone, bone on dark brown, or bone on crimson. No outline, shadow, gradient, rotation or stretching.
- **Space and size:** free space around it at least the height of the "T"; never smaller than about 17px high. In the header: 32px on a computer, 28px on a phone, centred.
- **Browser tab icon:** the logo's "T" in bone on crimson.

### Colours

*Mediterranean crimson on bone, decided by the owner ([D-032](decisions.md#d-032--the-palette-is-mediterranean-crimson-on-bone), which replaced burgundy). The design's reds and black are no longer used.*

| Name | Hex | Used for | Variable |
|------|-----|----------|----------|
| Crimson | `#9B1B30` | The brand colour: buttons, tags, the sign-in panel, the large section of the home page, the line under links, the current tab on a phone | `--tv-action`, `--tv-accent` |
| Bone | `#F1E9DD` | Page background; text on crimson and on dark brown. Used instead of pure white everywhere | `--tv-page`, `--tv-on-action` |
| Dark brown | `#332824` | Text, the logo, selected items, a button when you point at it, the focus outline | `--tv-text`, `--tv-focus` |
| Soft brown | `#6B5A52` | Secondary text | `--tv-text-muted` |
| Taupe | `#8A796D` | Borders of fields | `--tv-border` |
| Sand | `#DCD0BE` | Behind product photos | `--tv-photo` |
| Line | `#B9AA98` | Dividing lines | `--tv-divider` |
| Error | `#B4441F` | What failed, what can't be done, and "sold out". A brick red, kept apart from the crimson | `--tv-error` |
| Warning | `#8F5A1C` | What needs attention soon, such as low stock | `--tv-warning` |
| Success | `#526747` | What worked, what is available | `--tv-success` |
| Info | `#496984` | Neutral news | `--tv-info` |
| Night, black | `#211513`, `#0E0909` | The deepest browns, behind photos and the film (home page) | `--tv-night`, `--tv-black` |

- **Readable:** every text colour above reaches a contrast of at least 4.5 on bone, even in small text, and an error's hue stays at least 20 degrees from the crimson's. The tests of `@tunivibe/ui` check both.
- **The favicons and the e-mails** can't read the variables, so they write crimson, bone and dark brown themselves: change them with the palette.
- **Status colours** are only for statuses, never for decoration, and always come with a word: some people can't tell them apart.
- **Status messages** are dark brown text with a dot and a border in the status colour; a field in error has an error border.
- Colour swatches of a hoodie show its real colour.
- **Where the design shows other colours** (its light version): its red and deep red become crimson, or error for errors; its black becomes dark brown, including the tape label and the story section. What sits on a photo or on crimson keeps bone text: the home page hero, the captions on photos, the crimson section, the film.
- **Dark version** (Phase 4, [D-017](decisions.md#d-017--the-light-version-is-the-default-look)): its colours are still to choose. Crimson is too dark on black (2.2 against 4.5 on the near-black): it needs a lighter crimson. *(to decide)*

### Fonts

All from Google Fonts.

| Use | Font |
|-----|------|
| The logo, the home page headline and statement, the main title of each page | Sedgwick Ave Display 400, never smaller than 22px |
| Hoodie lines, and the sentence under a title | Sedgwick Ave 400, at least 18px |
| Other titles, buttons, menus | Archivo 600 |
| Text | Archivo 400: 16px, never smaller than 12px |

The dashboard is a working tool and is quieter: Sedgwick Ave Display appears only in its logo, its titles are Archivo 600.

### Icons

One set, "Sharp": a 24px grid, 1.5px lines, square ends and corners, so the logo stays the one loud element. An icon always comes with a text label, or a label for screen readers.

### Signature details

- **Tape label:** a hoodie's line sits on a small dark brown label with bone Sedgwick Ave text, tilted 1.5 degrees, on its card and its page. A hoodie without a line has no label; in the dashboard it reads "No line".
- **The crimson section** of the home page: "Some hoodies carry a line.", with one line shown large.
- **The footer** ends with the logo set across the full width of the page.

### Photography

- Product photos are 3:4, on a sand background.
- There are no real photos yet, including of the women's hoodies. *(to decide)*
- The home page can use the brand's own photos and film: the first screen, Homme and Femme, the film, customers' photos and a close-up of one hoodie. Until each is given, that part has its fallback or isn't shown ([home](features/home.md#what-the-page-shows)).

## Voice

### Tone

*(proposed)* TUNIVIBE talks like the sharp, funny friend from the neighbourhood: short spoken sentences, "tu" in French, never corporate.

Nothing is invented: no reviews, numbers, quotes or hoodie lines. A fact we don't know yet stays a visible `[PLACEHOLDER]`.

### Languages

- **Store:** French and English. It opens in French; English is behind the language switch. *(decided)*
- **Hoodie texts** (name, description, fit, care): French only, the same in both languages ([D-015](decisions.md#d-015--hoodie-texts-are-written-in-french-only)). *(decided)*
- **Dashboard:** French only ([D-020](decisions.md#d-020--the-dashboard-is-in-french-only)). *(decided)*
- **The lines on the hoodies:** shown in Latin letters on the site, not in Arabic letters, at the founder's request noted in the design. Which language they are in is still open (see the [vision](vision.md#the-lines)).

### Words we use and words we avoid

| Use | Avoid |
|-----|-------|
| | |

## Inspiration

- Brands or websites you like, and what you like about them
- Brands or websites you don't want TUNIVIBE to look like
