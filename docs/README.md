# TUNIVIBE Documentation

> **Last updated:** 2026-12-06

Everything about the TUNIVIBE platform: why we build it, what it does, how it is built, and what comes next.

## Map

**Why and what**

| Document | What it answers |
|----------|-----------------|
| [vision.md](vision.md) | Why TUNIVIBE exists, who it is for, what success looks like |
| [brand.md](brand.md) | How TUNIVIBE looks and speaks: logo, colours, fonts, tone |
| [legal/](legal/README.md) | Drafts of the terms of sale and the privacy policy, and what must happen before launch |
| [The design](brand.md#the-design) | Every screen of the store and the dashboard, and where the build differs from it |
| [glossary.md](glossary.md) | The words we use for the business, with one meaning each |
| [roadmap.md](roadmap.md) | Every feature, in what order, and its status |
| [features/](features/README.md) | One file per feature: idea → design → what shipped |

**How it's built**

| Document | What it answers |
|----------|-----------------|
| [architecture.md](architecture.md) | How the apps, the API and the database fit together; tech stack |
| [decisions.md](decisions.md) | Choices that are hard to undo, and why we made them |
| [plans/](plans/) | Step-by-step build plans, one per feature being built (written after its design is approved) |
| [modules/](modules/README.md) | One short page per code module: responsibility, limits, what to watch out for |

**Generated from the code** (never edit by hand)

| Reference | Where |
|-----------|-------|
| API reference: every endpoint, its request and response | http://localhost:4000/api/docs (when the API is running) |
| Database diagram and table descriptions | [database.md](database.md), regenerated on `pnpm db:migrate` and `pnpm install` |

## How the pieces fit together

```
vision ──► roadmap ──► feature file ──► modules (code)
  why       when &       idea →            where it lives
            status       design →
                         shipped
```

## Three rules

1. **Each fact lives in one place.** Status lives only in the roadmap. Endpoint and table details live only in the code (and its generated references). Other pages link to them instead of copying.
2. **Docs change with the code.** A change that adds a feature, a module or a hard-to-undo choice updates the docs in the same piece of work.
3. **Use the glossary words** in docs, code and screens.

## When to update what

| When this happens | Update this |
|-------------------|-------------|
| A new feature idea | New file in `features/` (Idea part); add it to the roadmap as `Idea` |
| Before building a feature | Write the Design part of its file; status `Designed` in the roadmap |
| A feature ships | Write the Shipped part; status `Done` in the roadmap |
| A new module | New page in `modules/` and a row in its README |
| A choice that is hard to undo (library, provider, data model) | New entry in `decisions.md` |
| A new business word | Add it to `glossary.md` |
| A database change | Nothing to write: `database.md` regenerates. Add `///` comments in the schema instead |

## Conventions

- File names are lowercase with dashes: `product-catalog.md`.
- Files starting with `_` are templates: copy them, don't edit them.
- Dates are written `YYYY-MM-DD`; every page has a "Last updated" line.
- Day-to-day tasks and bugs don't go here: they belong in an issue tracker (GitHub Issues once the repository is on GitHub).
