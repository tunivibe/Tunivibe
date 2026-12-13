# Dashboard: Settings (Réglages)

> **Location:** `src/views/settings/`, `src/lib/settings.ts`, `src/lib/settingsForm.ts` · **Features:** [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

Réglages, `/reglages`: the shop's contact details, the delivery areas (their governorates, days and price), free delivery from an amount, the delivery companies (with an optional tracking link containing `{numero}`) and the return period, saved all at once with "Enregistrer".

## Not responsible for

- The rules of what may be saved: the [data rules](schemas.md) (`settingsSchema`) and the [API](api-settings.md).
- The pages that save one record with a version (hoodies, drops): `useSavedForm` and `SavedPage`, which Réglages doesn't use.

## Depends on

[Sign-in](dashboard-sign-in.md) (`api`, the guard), `GET` and `PUT /api/admin/settings`, `AppField` (with its `placeholder`: "[Prix à définir]"), `ConfirmDialog` and `guardUnsavedWork` (the question when leaving with changes).

## Watch out for

- **Its own small save** rather than `useSavedForm`: load, one `PUT`, each field's error from the API, "Réglages enregistrés.".
- **A price of "0" is allowed** (the area costs nothing), unlike a hoodie's price; empty means no price yet, and that area's governorates can't order.
- **A hint containing `{numero}`** is set from the script: written in the template, `vue-tsc` lost the loop's names after it.
- **The delivery area's fields share rows** (`grid-template-rows: subgrid`, labels at the bottom of theirs): a label on two lines keeps every box level. The page uses the dashboard's full content width, as the other sections do.
