# Dashboard: sign-in

> **Location:** `apps/dashboard/src/lib/api.ts`, `src/stores/session.ts`, `src/router/index.ts`, `src/views/SignInView.vue`, `ForgotPasswordView.vue`, `NewPasswordView.vue`, `src/layout/AuthLayout.vue` · **Features:** [features/team-sign-in.md](../features/team-sign-in.md) · **Last updated:** 2026-12-06

## Responsible for

- The three pages that work without signing in: `/connexion`, `/mot-de-passe-oublie`, `/nouveau-mot-de-passe?jeton=…`, in their own layout (the burgundy TUNIVIBE panel on a computer, a burgundy band above the form below 900px wide).
- The guard: every other page needs a signed-in team member. A signed-out visitor goes to `/connexion?suite=<page>`, and comes back to that page after signing in.
- `apiFetch`, the dashboard's only way to call the API: it sends the cookies, and on a 401 renews the sign-in once and retries. If renewing fails while a member is signed in (removed, or password changed on another device), the dashboard forgets the member and opens `/connexion?suite=<page>` (`onSignedOut`, registered by the router).
- Who is signed in (`useSessionStore`), shown with "Se déconnecter" in the side menu and in the phone's "Plus" panel.

## Not responsible for

The tokens themselves: the dashboard never sees them (they are `HttpOnly` cookies). Their rules live in the [API](api-auth.md).

## Depends on

[Frame](dashboard-frame.md), `@tunivibe/schemas` (the forms check input with the same rules as the API), `@tunivibe/ui`. `VITE_API_BASE_URL` is the API's address.

## Watch out for

- **Call the API with `apiFetch`**, never with `fetch` directly, so the renewal works everywhere.
- **Tabs take turns to renew** (the Web Locks API, lock `tv-refresh`). Inside its turn, a tab first asks `/auth/me`, because another tab may already have renewed.
- **`safeNext`** follows `?suite=` only to a page of the dashboard: `//…`, `/\…` and full addresses go to `/commandes` instead.
- **Pages load on demand**, so in tests a navigation finishes after the import: wait for it with `vi.waitFor`, not just `flushPromises`. Tests of pages behind the guard start with `signedInPinia()` (`src/test-utils/session.ts`); `mountAt()` (`src/test-utils/mountPage.ts`) mounts a page at an address.
- The form texts come from the design. The wording for cases it doesn't cover (the API can't be reached, too many requests) is in the views.
