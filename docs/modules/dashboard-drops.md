# Dashboard: Drops

> **Location:** `apps/dashboard/src/views/drops/`, `src/lib/drops.ts`, `dropForm.ts`, `useSavedForm.ts`, `src/components/SavedPage.vue` · **Features:** [features/drops.md](../features/drops.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

- The list (`/drops`) and the page to prepare a drop (`/drops/nouveau`, `/drops/<id>`), with the panel that adds hoodies.
- Writing a release in French, in Tunisian time ("vendredi 18 décembre à 18:00, dans 10 jours").
- The list's "Vendues" column: "[12] sur [40] pièces vendues" with a bar (40 is the pieces sold and those left).
- What the pages that save one thing have in common, also used by [Hoodies](dashboard-hoodies.md): `useSavedForm` (opening, messages, saving, a lost answer, leaving, questions) and `SavedPage` (the title, "Enregistrer", the two columns).

## Not responsible for

Whether a drop is out: the [API](api-drops.md) says so, with its own clock. The page only believes what it last read, and tells the API (`out`), which refuses the save if it was wrong.

## Depends on

[Sign-in](dashboard-sign-in.md) (`apiFetch`), `@tunivibe/schemas`, `@tunivibe/ui`, `sortablejs`.

## Watch out for

- **`dropForm.ts` holds every rule of the form** as plain functions: the date, the warnings, the questions, what happens after a save. `DropView.vue` only connects them to the page.
- **The next page that edits one thing uses `useSavedForm` and `SavedPage`.** It gives its own functions and messages; the rules about versions and lost answers stay in one place.
- **A half-typed date is an empty value for the browser.** `ReleaseFields` reads `validity.badInput` too, also when the field is left, because the value may not have changed. Without it, "18/12/aaaa" would be saved as "no date".
- **Never build a date with the computer's own time zone.** Use `tunisMoment` and `tunisParts`, and give `timeZone: 'Africa/Tunis'` when writing one.
- **Questions follow from what the API last said,** so the API asks again when it knows better: hoodies put on sale meanwhile (`onSale`), a drop that came out (`out`).
- **Every new base may have crossed the release,** not only the one after a 409: also a lost save that the page finds again, or the save that brought the drop out. `lookAgain` of `useSavedForm` stops there, so that changes made before the release are never sent as if they had been made after it.
- **Use `useNow()` for what a page says about a release,** and the real time (`new Date()`) when deciding something at a click.
- **A page that asks the API when it opens must not do it in tests:** replace `fetch`, or the test reaches an API running on this computer.
