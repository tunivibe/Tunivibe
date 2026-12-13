# Dashboard: Hoodies

> **Location:** `apps/dashboard/src/views/hoodies/`, `src/lib/hoodies.ts`, `hoodieForm.ts`, `usePhotoUploads.ts`, `useSortable.ts`, `src/components/` · **Features:** [features/hoodies.md](../features/hoodies.md), [features/orders.md](../features/orders.md) · **Last updated:** 2026-12-13

## Responsible for

- The list (`/hoodies`), with its search, filters and page in the address.
- The page to add and edit a hoodie (`/hoodies/nouveau`, `/hoodies/<id>`), with photos and stock per colour.
- The form parts in `src/components/`, meant for the next features too: text field, text area, choice, switch, message, status, question window, side panel.
- The drop of each hoodie: a column and a filter in the list, a block on the page. It is chosen on the [drop's page](dashboard-drops.md).
- What orders change on the page: "+ N à envoyer" beside a size's stock (pieces of orders to confirm or being prepared), and the notices when a save or a delete is refused because of orders (`ordersInProgress`, naming the colours and sizes, and `ordered`).

## Not responsible for

The rules of a hoodie ([data rules](schemas.md)) and what happens to a save ([API](api-hoodies.md)).

## Depends on

`useSavedForm` and `SavedPage` (see [Drops](dashboard-drops.md)), [Sign-in](dashboard-sign-in.md) (`apiFetch`), `@tunivibe/schemas`, `@tunivibe/ui` (`TvProductCard` and `TvTape` are the store's own, so the preview is exact), `sortablejs`.

## Watch out for

- **`hoodieForm.ts` holds every rule of the form** as plain functions: which numbers changed, undoing, what is missing, a stock that moved, what happens after a save. Change and test them there; `HoodieView.vue` only connects them to the page.
- **`base` is the hoodie as the API last gave it.** Everything sent is the difference with it. After a save, `afterSave` takes the current stock numbers, except those typed since, which stay compared with what the page showed: without it, the next save could undo a sale.
- **An unanswered save may have worked.** Before trying again, the page (`useSavedForm`) reads the hoodie and looks for its own `saveId`, then checks that the version is exactly the one this save gives (the same one when only stock numbers were sent). Don't simplify this into a plain retry.
- **Requests that can hang have a time limit** (`withTimeout`): 30 seconds for a hoodie, 3 minutes for a photo. A save that runs out of time is an unanswered one.
- **Leaving is asked through `router.beforeEach`,** not `onBeforeRouteLeave`: after creating a hoodie, the same page goes from `/hoodies/nouveau` to its own address.
- **Signing out doesn't go through the router's question,** because the person is already signed out when the page changes. `useSavedForm` registers with `guardUnsavedWork` (`src/lib/unsavedWork.ts`), and the menus call `beforeLosingWork`.
- **Use `newId()`, not `crypto.randomUUID()`:** browsers offer the latter only on HTTPS and localhost, so a phone on the Wi-Fi would fail.
- **Fields use 16px text below 900px wide:** iPhones zoom into smaller ones.
- **In tests,** call `installDialog()` before anything that opens a dialog: jsdom doesn't have `showModal`.
