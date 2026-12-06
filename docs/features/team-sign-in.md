# Team sign-in

> **Phase and status:** see the [roadmap](../roadmap.md) · **Last updated:** 2026-12-06

This file grows with the feature: fill in **Idea** when it is proposed, **Design** before we build it, and **Shipped** when it is done.

---

## 1. Idea

### Summary

The dashboard opens only for the TUNIVIBE team: each team member signs in with their e-mail and password, stays signed in, can sign out, and can choose a new password by e-mail when they forget it.

### Why

Before real orders and customer details go into the dashboard, it must be locked. Today anyone who finds `admin.tuni-vibe.com` can open it.

### Who uses it

Team members: a few people at launch, all with full access. Accounts are added by the developer with a server command; roles and a team screen come in Phase 4 ([roadmap](../roadmap.md)).

### User stories

- As a *team member*, I want to sign in with my e-mail and password, so that only the team sees orders and customers.
- As a *team member*, I want to stay signed in on my phone and computer, so that I don't sign in every time.
- As a *team member*, I want to choose my own password from an e-mail when my account is created, so that nobody sends me a password.
- As a *team member*, I want a link by e-mail when I forget my password, so that I can get back in without help.
- As the *owner*, I want someone's access removed the moment they leave the team.

---

## 2. Design

### Goals and non-goals

- **Goals:**
  - A sign-in page, and every other dashboard page reachable only when signed in.
  - Every dashboard API route refuses anyone who isn't signed in.
  - Signing out, and the signed-in person's name with "Se déconnecter" at the bottom of the side menu.
  - "Mot de passe oublié ?": a reset link by e-mail. The same link, sent when an account is created, lets the new team member choose their first password.
  - Sending e-mail through Brevo ([D-019](../decisions.md#d-019--emails-are-sent-through-brevo)), reusable by the order e-mails later.
  - Server commands to add a team member and to remove one.
  - The data checks library, Zod, chosen for the first API endpoints that receive data ([D-023](../decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)).
- **Not in this feature:**
  - Roles, the team screen and invitations from the dashboard (Phase 4).
  - Customer accounts (Phase 2).
  - Two-step verification.
  - The design's link "Looking for your orders as a customer? Sign in on the shop": it comes with customer accounts.

### How it works

**Signing in**

```
┌────────────────────────────┬──────────────────────────────────┐
│                            │  Connexion à l'admin             │
│                            │  Réservé à l'équipe TUNIVIBE.    │
│                            │                                  │
│                            │  Adresse e-mail                  │
│  TUNIVIBE                  │  [                    ]          │
│  Admin                     │  Mot de passe                    │
│  (red panel)               │  [                    ]          │
│                            │  [   Se connecter    ]           │
│                            │  Mot de passe oublié ?           │
└────────────────────────────┴──────────────────────────────────┘
```

- `/connexion`, as in the design's `Admin-sign-in-light`: on a computer, a red panel (`--tv-accent`) on the left with the logo at 160px in bone and "Admin" in Sedgwick Ave at 40px; on the right, the form, at most 380px wide. On a phone the red panel is a band above the form.
- The form: "Connexion à l'admin" (Archivo 600, 28px), "Réservé à l'équipe TUNIVIBE.", the e-mail and password fields (52px high), the "Se connecter" button (`TvButton`, 52px), the link "Mot de passe oublié ?".
- Wrong e-mail or password: one message above the form, "Connexion impossible. L'adresse e-mail ou le mot de passe n'est pas bon. Vérifie les deux, ou réinitialise ton mot de passe." It never says which one was wrong. The e-mail stays filled in.
- After 5 wrong passwords in a row for the same address, that address is paused for 15 minutes: "Trop d'essais. Réessaie dans 15 minutes." The pause applies even with the right password, and it is counted for any typed address, with or without an account, so it never reveals which addresses belong to the team *(my call)*. Choosing a new password through an e-mail link lifts the pause, so a team member always has a way back in.
- Signed in, the team member lands on the page they first asked for (`/connexion?suite=/drops` goes to `/drops`), otherwise on **Commandes**.
- Any dashboard address opened while signed out goes to `/connexion?suite=<that address>`.

**Staying signed in, and signing out**

- A team member stays signed in for 30 days after their last visit, on each device separately.
- At the bottom of the side menu (and of the phone's "Plus" panel): the team member's name and "Se déconnecter". Signing out ends the session on that device at once and opens `/connexion`.
- Removing a team member (server command) ends all their sessions within 15 minutes at most (the life of an access token).

**Choosing a password** (forgotten, or first time)

- "Mot de passe oublié ?" opens `/mot-de-passe-oublie`: "Indique ton adresse e-mail. Nous t'envoyons un lien pour choisir un nouveau mot de passe.", the e-mail field, "Envoyer le lien", "Retour à la connexion".
- After sending, whatever the address: "Vérifie tes e-mails. Si un compte utilise [l'adresse], nous lui avons envoyé un lien pour choisir un nouveau mot de passe. Le lien fonctionne pendant 1 heure. Pense à regarder dans les indésirables.", with "Renvoyer le lien". The page never says whether the address has an account.
- The e-mail ("Choisis un nouveau mot de passe TUNIVIBE") holds a link to `/nouveau-mot-de-passe?jeton=…` on the dashboard.
- That page: "Choisis ton mot de passe", the password field ("Au moins 12 caractères."), "Enregistrer et me connecter". Saving signs the team member in and ends their other sessions.
- A link that is expired (after 1 hour) or already used: "Ce lien a expiré ou a déjà servi." with "Demander un nouveau lien".
- When an account is created, the new team member gets the same kind of link by e-mail ("Bienvenue dans l'équipe TUNIVIBE"), valid 7 days.

**Adding and removing team members** (developer, on the server)

- `pnpm --filter @tunivibe/api team:add --name "Prénom Nom" --email adresse@exemple.com` creates the account without a password and sends the welcome e-mail.
- `pnpm --filter @tunivibe/api team:remove --email adresse@exemple.com` disables the account and ends its sessions. The account is kept (disabled), so the orders it handled still show who did it.
- On a computer without Brevo set up, e-mails are printed in the API's terminal instead of being sent, so the whole flow can be tested.

### How the tokens work

Tokens (JWT) were chosen by the owner ([D-022](../decisions.md#d-022--team-sign-in-uses-tokens-jwt)). They are used in the safe way:

- **Access token:** a JWT signed with `AUTH_JWT_SECRET` (HS256), holding the team member's id, valid **15 minutes**. Sent by the API in a cookie `tv_access` (`HttpOnly`, `SameSite=Lax`, `Secure` on the server, `Path=/api`). Scripts in the page can't read it.
- **Refresh token:** `<session id>.<long random value>`, valid **30 days**, in a cookie `tv_refresh` (`HttpOnly`, `SameSite=Lax`, `Secure` on the server, `Path=/api/auth`). The database keeps only the hash of the random part. Each use replaces it with a new one (rotation). *(My call:)* if the token that was just replaced comes back within **60 seconds** (two tabs refreshing at once, or a reply lost on a phone), it is quietly refused with a 401 and nothing else happens; if an older one comes back, or the replaced one after 60 seconds, all the sessions of that team member end (a stolen token was replayed).
- The dashboard never handles tokens: its requests carry the cookies (`credentials: 'include'`). When a request gets a 401, the dashboard calls `/api/auth/refresh` once and retries; if that fails, it opens `/connexion`. Tabs take turns to refresh (the browser's Web Locks API): a tab that waited first checks `/api/auth/me`, and refreshes only if it is still signed out *(my call)*.
- The store, the dashboard and the API share the same site (`tuni-vibe.com`, or `localhost` on a computer), so the cookies travel with the dashboard's requests to the API. Requests that change something must come from the dashboard's address (CORS plus an `Origin` check), which blocks forged requests from other sites.

### Data

New Prisma models, each field with a `///` comment ([database.md](../database.md) is regenerated):

- **`TeamMember`:** `id`, `name`, `email` (unique, stored in lower case), `passwordHash` (empty until chosen), `disabledAt`, `createdAt`, `updatedAt`.
- **`TeamSession`:** `id`, `teamMemberId`, `refreshTokenHash` (unique), `previousTokenHash`, `rotatedAt`, `expiresAt`, `lastUsedAt`, `revokedAt`, `userAgent`, `createdAt`. One per signed-in device.
- **`SignInThrottle`:** `emailHash` (unique: SHA-256 of the typed address in lower case, so strangers' addresses are never stored in clear), `failures`, `lockedUntil`, `updatedAt`. Rows unused for 24 hours are deleted.
- **`PasswordLink`:** `id`, `teamMemberId`, `tokenHash` (unique), `purpose` (`welcome` or `reset`), `expiresAt`, `usedAt`, `createdAt`.

Passwords are stored only as a `scrypt` hash (Node's own `crypto`, a random salt per password). Tokens are stored only as SHA-256 hashes.

### API

| Method | Path | Who can call it | What it does |
|--------|------|-----------------|--------------|
| POST | `/api/auth/sign-in` | Anyone | Checks e-mail and password, sets both cookies, returns the team member (`id`, `name`, `email`) |
| POST | `/api/auth/refresh` | Holder of a refresh cookie | Rotates the refresh token, sets new cookies |
| POST | `/api/auth/sign-out` | Signed in | Ends this device's session, clears the cookies |
| GET | `/api/auth/me` | Signed in | Returns the signed-in team member |
| POST | `/api/auth/password-link` | Anyone | Sends a reset link if the e-mail belongs to an active account; always answers 204 |
| POST | `/api/auth/password` | Holder of a valid link | Sets the new password, ends other sessions, signs in on this device |

- Every future dashboard route sits under `/api/admin/...` and is protected by a guard that requires a valid access token from an active team member. Health and the store's future public routes stay open.
- `/api/auth/*` is limited to 10 requests per minute per IP address (`@nestjs/throttler`).
- Request bodies are checked with Zod schemas from a new shared package, `@tunivibe/schemas` ([D-023](../decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps)), used by the API and the dashboard's forms: e-mail (valid format, at most 254 characters), password (12 to 256 characters).
- Errors: 401 for a wrong e-mail or password (same answer for both), 423 while paused (with the minutes left), 400 for invalid input, 410 for an expired or used link.

### E-mail

- An `EmailModule` in the API with one service, `send({ to, subject, html, text })`, calling Brevo's transactional e-mail API with `BREVO_API_KEY`. Without that key (on a computer), it prints the e-mail in the terminal instead.
- Sender `TUNIVIBE <noreply@tuni-vibe.com>` (`EMAIL_FROM`). Links point to `DASHBOARD_URL`.
- Two e-mails, in French, plain and short, with the logo in text: the welcome e-mail and the reset e-mail.

### Dashboard

- New pages, outside the side menu layout: `/connexion`, `/mot-de-passe-oublie`, `/nouveau-mot-de-passe`.
- A router guard: every page except these three needs a signed-in team member (asks `/api/auth/me` once, then keeps the answer).
- A small API client (`fetch` with `credentials: 'include'`, the refresh-and-retry-once rule, and a redirect to `/connexion` when signed out).
- The side menu and the phone's "Plus" panel show the team member's name and "Se déconnecter".

### Configuration

| App | Variable | Meaning | Local value |
|-----|----------|---------|-------------|
| API | `AUTH_JWT_SECRET` | Signs the access tokens; at least 32 characters; the API refuses to start without it | a random value in `.env` |
| API | `DASHBOARD_URL` | The dashboard's address, for links in e-mails and the `Origin` check | `http://localhost:5173` |
| API | `BREVO_API_KEY` | Brevo's key; empty means e-mails are printed instead of sent | empty |
| API | `EMAIL_FROM` | Sender of the e-mails | `TUNIVIBE <noreply@tuni-vibe.com>` |

On the server, `tuni-vibe.com` needs Brevo's DNS records ([D-019](../decisions.md#d-019--emails-are-sent-through-brevo)) before e-mails are sent for real.

### Rules, edge cases and errors

- E-mails are compared in lower case and without surrounding spaces.
- A disabled team member can't sign in, refresh or ask for a link (the reset request still answers 204).
- Asking for a new link makes the earlier unused links of that person invalid.
- A new password ends all the other sessions of that team member.
- The pause after 5 wrong passwords lasts 15 minutes; a successful sign-in resets the count.
- If Brevo fails, the reset request still answers 204 (so it reveals nothing) and the error is logged; `team:add` reports the failure.

### Security and permissions

- Signed-in team members can use the whole dashboard; there are no roles until Phase 4.
- Passwords and tokens are never logged, and never returned by the API.
- Comparisons of hashes are done in constant time.
- The dev site keeps its own password in front ([D-018](../decisions.md#d-018--how-the-platform-runs-on-the-server)). For "Going live": that password must cover the dev store and dev dashboard addresses only, not the dev API, because browsers don't send a site password with the dashboard's calls to the API; the API is protected by this sign-in.

### Testing

- **API, unit:** password hashing and checking; token signing and checking; the pause after 5 wrong passwords; refresh rotation and the end of all sessions when an old refresh token comes back; links expiring and working once; the e-mail service printing without a key.
- **API, end to end** (with the local database): sign in, `/me`, refresh, sign out; wrong password; paused account; forgotten password from request to new password; a protected `/api/admin` route answering 401 without a token; the throttle.
- **Dashboard:** the guard sends a signed-out visitor to `/connexion?suite=…` and back after signing in; the sign-in form's error and pause messages; the client refreshes once on a 401; "Se déconnecter".
- **By hand:** the whole flow with e-mails printed in the terminal. The check with real e-mails through Brevo moves to the "Going live" feature, which sets up Brevo's DNS records and the dev site.

### Open questions

- None blocking. The reply-to address of e-mails is still open ([D-019](../decisions.md#d-019--emails-are-sent-through-brevo)).

---

## 3. Shipped

- **Shipped on:** 2026-12-06 (branch `feature/team-sign-in`)
- **What changed from the design:**
  - `@tunivibe/schemas` is compiled to `dist/` on install and build, because the API runs as plain Node; `pnpm dev` builds it first.
  - Signing in accepts any password of 1 to 256 characters: the 12-character rule applies only when choosing one.
  - The end-to-end tests run on their own database, `tunivibe_test` (`TEST_DATABASE_URL`), created and migrated by the tests. `pnpm db:migrate` now also regenerates the Prisma client and [database.md](../database.md).
  - Passwords are normalised (Unicode NFKC) before hashing, so the same password typed on another keyboard still matches.
  - The team commands run the compiled API (`nest build`, then `node`), because NestJS needs decorator data that tsx can't produce. Removing a member also ends their unused password links.
  - An unknown address is checked against a dummy password hash, so it takes as long as a wrong password, not only giving the same answer.
  - When an address is paused, its count starts again at 0, so after the pause it has 5 new tries.
  - Signing out needs no valid access token (the refresh cookie is enough), so an expired token never stops anyone from signing out.
  - The `Origin` check applies to requests that change something (`POST`), not to `GET`.
  - `?suite=` is followed only to a page of the dashboard: `//…`, `/\…` and full addresses go to Commandes.
  - The wording the design didn't cover: "Indique ton mot de passe." (empty password), "Connexion impossible pour le moment. Réessaie dans un instant." (API unreachable), "Trop de demandes. Réessaie dans une minute." (too many requests for a link), and "Nouveau mot de passe" as the field's label.
  - `/nouveau-mot-de-passe` without a link shows "Ce lien a expiré ou a déjà servi." straight away.
  - Found by hand: in the side menu the name sits above "Se déconnecter", so a usual name is never cut; on a phone the red band's logo lines up with the form on the left.
  - Found in the final review, now tested: when renewing fails while the dashboard is open, it opens `/connexion?suite=<page>` (the design asked for it; the plan had left it out). The dashboard routes (`/api/admin/*`, `/api/auth/me`) refuse other websites for every method, not only `POST`, because the store shares the site and its requests would carry the team's cookies. Wrong passwords sent at the same time all count towards the pause. Of two renewals arriving at the same moment only one replaces the token, and the refused one leaves the cookies alone. `team:add` says in French when the welcome e-mail didn't go, and running it again sends a new link to a member who hasn't chosen a password.
  - Checked by hand with e-mails printed in the terminal. Real e-mails through Brevo, and trusting Caddy's `X-Forwarded-For` for the throttle, are left to "Going live".
  - **Later the same day, the colours changed:** the red panel is now burgundy, and errors have their own colour ([D-024](../decisions.md#d-024--the-palette-is-burgundy-and-bone)).
- **Modules:** [api-auth](../modules/api-auth.md), [api-email](../modules/api-email.md), [dashboard-sign-in](../modules/dashboard-sign-in.md), [schemas](../modules/schemas.md)
