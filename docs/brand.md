# Brand

> **Status:** Draft. The look and the voice come from [the design](#the-design). Parts marked *proposed* are still to confirm, and parts marked *to decide* are open.
> **Last updated:** 2026-12-06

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

The build follows the design, except in five places where the owner decided differently on 2026-12-06:

| Topic | The design | What we build |
|-------|------------|---------------|
| The name in running text | "Tunivibe" (TUNIVIBE only in the logo) | TUNIVIBE everywhere ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)) |
| Store language | Opens in English, French behind the switch | Opens in French, English behind the switch |
| Hoodie texts | In English | In French only ([D-015](decisions.md#d-015--hoodie-texts-are-written-in-french-only)) |
| Dashboard language | English | French only ([D-020](decisions.md#d-020--the-dashboard-is-in-french-only)) |
| Default look | Dark, with a light version of every screen | Light; the dark version comes in Phase 4 ([D-017](decisions.md#d-017--the-light-version-is-the-default-look)) |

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
- **One colour only:** bone on black, black on bone, or bone on red. No outline, shadow, gradient, rotation or stretching.
- **Space and size:** free space around it at least the height of the "T"; never smaller than about 17px high. In the header: 32px on a computer, 28px on a phone, centred.
- **Browser tab icon:** a red "T" on black, as a stand-in. *(to decide)*

### Colours

| Name | Hex | Used for |
|------|-----|----------|
| Black | `#0B0B0B` | Page background; text on light backgrounds |
| Bone | `#EDE6DA` | Text on black, the story section, selected states. Used instead of pure white everywhere |
| Red | `#C9281E` | The one red section of the home page, error borders, link focus |
| Deep red | `#B3221A` | Every button, and tags with small text |
| Sand | `#D6CFC2` | Behind product photos; secondary text on black |
| Grey | `#A8A29A` | Small labels on black, input borders |
| Line | `#3A3A3A` | Borders on black |

- Never red text smaller than 24px on black.
- Errors are bone text with a red dot, a red field border and a red alert border.
- Colour swatches of a hoodie show its real colour.
- **Light version, the default ([D-017](decisions.md#d-017--the-light-version-is-the-default-look)):** the same screens with the page colours swapped:
  - bone page and black text; Line `#3A3A3A` for secondary text and input borders; Grey `#A8A29A` for dividers
  - photos stay on sand; the tape label turns black with bone text; buttons and tags stay deep red with bone text
  - what sits on a photo or on red keeps its dark colours: the home page hero, captions on photos, the red section, the film; the story section turns black
- **Dark version** (Phase 4): the colours as listed in the table above.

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

- **Tape label:** a hoodie's line sits on a small bone label with black Sedgwick Ave text, tilted 1.5 degrees, on its card and its page. A hoodie without a line has no label; in the dashboard it reads "No line".
- **The red section** of the home page: "Some hoodies carry a line.", with one line shown large.
- **The footer** ends with the logo set across the full width of the page.

### Photography

- Product photos are 3:4, on a sand background.
- There are no real photos yet, including of the women's hoodies. *(to decide)*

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
