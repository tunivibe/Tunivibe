# Team Sign-in Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Lock the dashboard behind team sign-in with tokens in cookies, password links by e-mail through Brevo, and server commands to add and remove team members.

**Architecture:** A shared Zod package (`@tunivibe/schemas`) defines the request rules once. The API gains four Prisma models, an `EmailModule` (Brevo, or printed in the terminal), and an `AuthModule` that issues a 15-minute JWT and a rotating 30-day refresh token in `HttpOnly` cookies, plus a guard for `/api/admin/*`. The dashboard gets an API client that refreshes once on a 401 (tabs take turns with Web Locks), a session store, a router guard, and three sign-in pages.

**Tech Stack:** NestJS 12, `@nestjs/jwt`, `@nestjs/throttler`, `cookie-parser`, Prisma 7 + PostgreSQL 18, Zod 4, Node `crypto` (`scrypt`, `randomBytes`, `timingSafeEqual`), `tsx` for the server commands, Vue 3 + Pinia + Vue Router, Vitest, supertest.

**Spec:** [docs/features/team-sign-in.md](../features/team-sign-in.md). Read it first; it fixes every duration, message and route used below. Decisions [D-022](../decisions.md#d-022--team-sign-in-uses-tokens-jwt) and [D-023](../decisions.md#d-023--data-is-checked-with-zod-schemas-shared-by-the-apps).

## Global Constraints

- TypeScript `~6.0`; the API is ESM: relative imports end in `.js`; the Prisma client comes from `src/generated/prisma/client.js`.
- Durations: access token **15 min**; refresh token **30 days**, renewed at each use; replaced refresh token tolerated (quietly refused) for **60 s**; reset link **1 h**; welcome link **7 days**; **5** wrong passwords → address paused **15 min**; `/api/auth/*` throttled to **10 requests / minute / IP**.
- Cookies: `tv_access` (`Path=/api`) and `tv_refresh` (`Path=/api/auth`), both `HttpOnly`, `SameSite=Lax`, `Secure` when `NODE_ENV=production`.
- Passwords: 12 to 256 characters; stored only as `scrypt` hashes. Tokens and link secrets stored only as SHA-256 hashes; compared with `timingSafeEqual`. Never logged, never returned.
- E-mail addresses are trimmed and lower-cased before any lookup or hash.
- Status codes: 401 wrong credentials or not signed in (one generic message), 423 paused (`{ minutesLeft }`), 400 invalid input, 410 expired or used link, 204 for `password-link` whatever the address.
- The dashboard's texts are French, written in the components, with "tu" (copy table in Task 8).
- `AUTH_JWT_SECRET` shorter than 32 characters or missing: the API refuses to start.
- Branch `feature/team-sign-in` from `develop`; one commit per task.

## Review Focus

1. **Two tabs renewing at once:** the second refresh with the just-replaced token must not sign the member out everywhere. Tests in Task 6 (API: reuse within 60 s → 401, session still usable with the new token) and Task 7 (client: two simultaneous 401s cause one refresh).
2. **An address typed with capitals or spaces** (` Sadek@Example.com `) signs in like the stored one. Test in Task 6.
3. **A reset link used twice, used late, or replaced by a newer one** answers 410 and the dashboard says "Ce lien a expiré ou a déjà servi." Tests in Tasks 6 and 8.
4. **A team member removed while their access token still runs:** `/api/admin/*` answers 401 at once, because the guard checks the member in the database, not only the token. Test in Task 6.
5. **`/connexion?suite=https://autre-site.example`** must never send anyone outside the dashboard after sign-in (only paths starting with a single `/`). Test in Task 7.

---

## File structure

```
packages/schemas/                 @tunivibe/schemas: Zod rules shared by the apps
└── src/index.ts, auth.ts, __tests__/auth.spec.ts
apps/api/
├── prisma/schema.prisma          + TeamMember, TeamSession, PasswordLink, SignInThrottle
├── src/config/env.ts             reads and checks the environment
├── src/common/zod-validation.pipe.ts
├── src/email/                    email.module.ts, email.service.ts, templates.ts
├── src/auth/
│   ├── auth.module.ts, auth.controller.ts, auth.service.ts
│   ├── passwords.ts              scrypt hash / verify
│   ├── tokens.ts                 access JWT, refresh token format, hashing
│   ├── cookies.ts                set / clear the two cookies
│   ├── team-member.guard.ts      protects /api/admin/*
│   └── same-origin.guard.ts      Origin check on state-changing auth routes
├── src/admin/admin.controller.ts GET /api/admin/ping (proves the guard)
├── src/cli/team.ts               team:add, team:remove
└── test/                         auth.e2e-spec.ts, helpers/db.ts, global-setup.ts
apps/dashboard/src/
├── lib/api.ts                    apiFetch: cookies, refresh once, Web Locks
├── stores/session.ts             the signed-in member
├── router/index.ts               + guard and the three public pages
├── layout/AuthLayout.vue         the red panel + form column
└── views/SignInView.vue, ForgotPasswordView.vue, NewPasswordView.vue
```

---

### Task 1: The shared rules package

**Files:** Create `packages/schemas/package.json` (`@tunivibe/schemas`, exports `./src/index.ts`, scripts `test`, `lint` like `@tunivibe/ui`, dependency `zod@^4`), `tsconfig.json`, `vitest.config.ts`, `src/auth.ts`, `src/index.ts`. Test: `src/__tests__/auth.spec.ts`.

**Interfaces:**
- Produces: `emailSchema` (trims, lower-cases, valid e-mail, ≤ 254), `passwordSchema` (12–256 chars, not trimmed), `signInSchema = { email, password }`, `passwordLinkRequestSchema = { email }`, `setPasswordSchema = { token: string (1–512), password }`, and their inferred types `SignInInput`, `PasswordLinkRequest`, `SetPasswordInput`.

- [ ] **Step 1: Create the branch** — `git switch develop && git switch -c feature/team-sign-in`
- [ ] **Step 2: Write the failing tests**

```ts
it('normalises an e-mail address', () => {
  expect(emailSchema.parse('  Sadek@Example.COM ')).toBe('sadek@example.com')
})
it.each(['', 'pas-un-email', `${'a'.repeat(250)}@x.tn`])('rejects %j', (value) => {
  expect(emailSchema.safeParse(value).success).toBe(false)
})
it('wants 12 to 256 characters in a password, spaces kept', () => {
  expect(passwordSchema.safeParse('a'.repeat(11)).success).toBe(false)
  expect(passwordSchema.parse(' douze carac ')).toBe(' douze carac ')
  expect(passwordSchema.safeParse('a'.repeat(257)).success).toBe(false)
})
it('checks a sign-in body', () => {
  expect(signInSchema.parse({ email: 'A@B.TN', password: 'x'.repeat(12) })).toEqual({ email: 'a@b.tn', password: 'x'.repeat(12) })
})
```

- [ ] **Step 3: Run, see them fail** — `pnpm install && pnpm --filter @tunivibe/schemas test` → FAIL (module missing)
- [ ] **Step 4: Write `auth.ts` and `index.ts`**
- [ ] **Step 5: Run, see them pass** — `pnpm --filter @tunivibe/schemas test && pnpm --filter @tunivibe/schemas lint` → PASS
- [ ] **Step 6: Commit** — `Add the shared Zod rules package with the sign-in rules`

---

### Task 2: The data and a test database

**Files:** Modify `apps/api/prisma/schema.prisma`, `apps/api/.env.example` (add `TEST_DATABASE_URL`), `apps/api/vitest.config.e2e.ts` (globalSetup, `fileParallelism: false`). Create `apps/api/test/global-setup.ts`, `apps/api/test/helpers/db.ts`. Generated: the migration, `docs/database.md`.

**Interfaces:**
- Produces: Prisma models exactly as the spec's Data section (`TeamMember`, `TeamSession` with `previousTokenHash`, `rotatedAt`; `PasswordLink` with enum `PasswordLinkPurpose { welcome reset }`; `SignInThrottle` keyed by `emailHash`), every model and field with a `///` comment. `TeamSession` and `PasswordLink` cascade on member delete (members are disabled, never deleted, but the cascade keeps tests simple).
- Produces: `TEST_DATABASE_URL` (local `postgresql://tunivibe:tunivibe_dev_password@localhost:5432/tunivibe_test?schema=public`); `global-setup.ts` creates the database if missing and runs `prisma migrate deploy` against it; the e2e run uses it as `DATABASE_URL`. `resetDatabase(prisma)` in `helpers/db.ts` empties the four tables.

- [ ] **Step 1: Write the models; run** `pnpm db:up && pnpm --filter @tunivibe/api exec prisma migrate dev --name team-sign-in` → a migration folder is created, `docs/database.md` lists the four tables with their comments.
- [ ] **Step 2: Write the global setup and helper; run** `pnpm --filter @tunivibe/api test:e2e` → the two existing e2e tests PASS against `tunivibe_test`.
- [ ] **Step 3: Commit** — `Add the team sign-in data and a separate test database`

---

### Task 3: Passwords, tokens and environment

**Files:** Create `apps/api/src/config/env.ts`, `src/auth/passwords.ts`, `src/auth/tokens.ts`, `src/common/zod-validation.pipe.ts`. Modify `apps/api/package.json` (add `@nestjs/jwt`, `@nestjs/throttler`, `cookie-parser`, `@types/cookie-parser`, `zod`, `@tunivibe/schemas`), `apps/api/.env.example`. Tests next to each file (`*.spec.ts`).

**Interfaces:**
- Produces `readEnv(source: Record<string, string | undefined>): Env` with `authJwtSecret`, `dashboardUrl` (default `http://localhost:5173`), `brevoApiKey?`, `emailFrom` (default `TUNIVIBE <noreply@tuni-vibe.com>`), `cookieSecure` (`NODE_ENV === 'production'`); throws when `AUTH_JWT_SECRET` is missing or shorter than 32 characters. `ConfigModule` validates with it at startup.
- Produces `hashPassword(password: string): Promise<string>` (format `scrypt$N$r$p$saltBase64$hashBase64`, `N=16384, r=8, p=1`, 16-byte salt, 64-byte key) and `verifyPassword(password: string, stored: string): Promise<boolean>`.
- Produces `newSecret(): string` (32 random bytes, base64url), `sha256(value: string): string` (hex), `safeEqual(a: string, b: string): boolean`, `formatRefreshToken(sessionId: string, secret: string): string` (`<sessionId>.<secret>`), `parseRefreshToken(value: string): { sessionId: string; secret: string } | null`.
- Produces `ZodValidationPipe(schema)`: returns the parsed value, or throws `BadRequestException` with the issues.

- [ ] **Step 1: Write the failing tests**

```ts
it('refuses to start without a long enough JWT secret', () => {
  expect(() => readEnv({})).toThrow(/AUTH_JWT_SECRET/)
  expect(() => readEnv({ AUTH_JWT_SECRET: 'court' })).toThrow(/32/)
})
it('verifies the right password only', async () => {
  const stored = await hashPassword('un mot de passe solide')
  expect(stored).toMatch(/^scrypt\$16384\$8\$1\$/)
  expect(await verifyPassword('un mot de passe solide', stored)).toBe(true)
  expect(await verifyPassword('un autre mot de passe', stored)).toBe(false)
})
it('hashes the same password differently each time', async () => {
  expect(await hashPassword('x'.repeat(12))).not.toBe(await hashPassword('x'.repeat(12)))
})
it('reads back a refresh token and rejects malformed ones', () => {
  expect(parseRefreshToken(formatRefreshToken('abc', 'def'))).toEqual({ sessionId: 'abc', secret: 'def' })
  for (const bad of ['', 'abc', 'abc.', '.def', 'a.b.c']) expect(parseRefreshToken(bad)).toBeNull()
})
it('turns invalid input into a 400', () => {
  expect(() => new ZodValidationPipe(signInSchema).transform({ email: 'x' })).toThrow(BadRequestException)
})
```

- [ ] **Step 2: Run, see them fail** — `pnpm --filter @tunivibe/api test` → FAIL
- [ ] **Step 3: Implement the four files; wire `readEnv` into `ConfigModule.forRoot({ validate })`; add `AUTH_JWT_SECRET`, `DASHBOARD_URL`, `BREVO_API_KEY`, `EMAIL_FROM` to `.env.example` (and a random secret to the local `.env`)**
- [ ] **Step 4: Run, see them pass** — `pnpm --filter @tunivibe/api test && pnpm --filter @tunivibe/api lint` → PASS
- [ ] **Step 5: Commit** — `Add password hashing, token helpers and environment checks`

---

### Task 4: Sending e-mail

**Files:** Create `apps/api/src/email/email.module.ts`, `email.service.ts`, `templates.ts`, `email.service.spec.ts`, `templates.spec.ts`.

**Interfaces:**
- Produces `EmailService.send(message: { to: string; subject: string; html: string; text: string }): Promise<void>`: with a Brevo key, `POST https://api.brevo.com/v3/smtp/email` with headers `api-key`, `content-type: application/json` and body `{ sender: { name: 'TUNIVIBE', email: 'noreply@tuni-vibe.com' }, to: [{ email }], subject, htmlContent, textContent }` (sender parsed from `EMAIL_FROM`); throws on a non-2xx answer. Without a key: logs `[e-mail] to … · subject …` and the text body, sends nothing.
- Produces `welcomeEmail(name: string, link: string)` and `resetEmail(link: string)`, each `{ subject, html, text }`. Subjects: "Bienvenue dans l'équipe TUNIVIBE" and "Choisis un nouveau mot de passe TUNIVIBE". The link appears in both html and text; the reset e-mail says the link works for 1 hour, the welcome one 7 days.

- [ ] **Step 1: Write the failing tests** — with `fetch` stubbed (`vi.stubGlobal`): the Brevo call's URL, headers and JSON body; a 400 from Brevo throws; without a key, `fetch` is not called and the logger receives the subject and the link. Templates: subject strings exact, the link present in html and text, the html escapes a name like `<script>`.
- [ ] **Step 2: Run, see them fail**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, see them pass** — `pnpm --filter @tunivibe/api test` → PASS
- [ ] **Step 5: Commit** — `Send e-mails through Brevo, or print them when no key is set`

---

### Task 5: Server commands to add and remove team members

**Files:** Create `apps/api/src/team/team.service.ts` (+ `team.module.ts`), `apps/api/src/cli/team.ts`, `apps/api/test/team.e2e-spec.ts`. Modify `apps/api/package.json`: devDependency `tsx`, scripts `"team:add": "tsx --env-file-if-exists=.env src/cli/team.ts add"`, `"team:remove": "tsx --env-file-if-exists=.env src/cli/team.ts remove"`.

**Interfaces:**
- Consumes: `emailSchema`, `newSecret`, `sha256`, `EmailService`, `welcomeEmail`.
- Produces `TeamService.add(name: string, email: string): Promise<TeamMember>` (creates the member without password, creates a `welcome` `PasswordLink` valid 7 days, sends the welcome e-mail with `${DASHBOARD_URL}/nouveau-mot-de-passe?jeton=<secret>`; refuses an address already used), `TeamService.remove(email: string): Promise<void>` (sets `disabledAt`, revokes every session).
- Produces `TeamService.createPasswordLink(member, purpose): Promise<string>` (marks earlier unused links of that member as used, returns the secret) — reused by Task 6.
- The CLI parses `--name` and `--email`, prints one line in French ("Compte créé pour … : un e-mail de bienvenue a été envoyé." / "Accès retiré pour …"), exits 1 with the error message on failure.

- [ ] **Step 1: Write the failing tests** (e2e, real test database, `EmailService` replaced by a recorder): `add` creates a member without password and one welcome link expiring in 7 days, and sends one e-mail whose text holds `/nouveau-mot-de-passe?jeton=`; adding the same address twice (with different case) fails; `remove` sets `disabledAt` and revokes the member's sessions.
- [ ] **Step 2: Run, see them fail** — `pnpm --filter @tunivibe/api test:e2e`
- [ ] **Step 3: Implement the service, the module and the CLI** (the CLI builds a Nest application context with `TeamModule`)
- [ ] **Step 4: Run, see them pass; then by hand** `pnpm --filter @tunivibe/api team:add --name "Test" --email test@exemple.tn` prints the welcome e-mail in the terminal and the success line.
- [ ] **Step 5: Commit** — `Add server commands to add and remove team members`

---

### Task 6: Signing in, refreshing, signing out and password links

**Files:** Create `apps/api/src/auth/auth.module.ts`, `auth.controller.ts`, `auth.service.ts`, `cookies.ts`, `team-member.guard.ts`, `same-origin.guard.ts`, `apps/api/src/admin/admin.controller.ts` (+ module), `apps/api/test/auth.e2e-spec.ts`. Modify `src/app.module.ts` (AuthModule, AdminModule, `ThrottlerModule` 10/60 s applied to the auth controller), `src/app.setup.ts` (`cookie-parser`).

**Interfaces:**
- Consumes: Tasks 1, 3, 4, 5.
- Produces the routes of the spec's API table. `POST /api/auth/sign-in` → 200 `{ id, name, email }` and both cookies; `GET /api/auth/me` → 200 member or 401; `POST /api/auth/refresh` → 204 and new cookies; `POST /api/auth/sign-out` → 204 and cleared cookies; `POST /api/auth/password-link` → 204 always; `POST /api/auth/password` → 200 member and cookies.
- Produces `TeamMemberGuard` (reads `tv_access`, verifies the JWT, loads the member, refuses a disabled or missing one, puts it on `request.teamMember`) and `GET /api/admin/ping` → `{ ok: true }` behind it.
- `SameOriginGuard` on every `POST /api/auth/*`: a request whose `Origin` header is present and isn't `DASHBOARD_URL` gets 403.
- Rules (spec): the throttle row per `sha256(email)`, 5 failures → `lockedUntil` +15 min → 423 `{ minutesLeft }` (also with the right password), success resets it; refresh rotation storing `previousTokenHash` and `rotatedAt`; previous token within 60 s → 401 without revoking; any other mismatch on a known session → revoke all the member's sessions and 401; setting a password marks the link used, deletes the address's throttle row, revokes the other sessions, opens a new one. Throttle rows not updated for 24 h are deleted at each sign-in attempt. If sending the reset e-mail fails, `password-link` still answers 204 and logs the error.

- [ ] **Step 1: Write the failing tests** (supertest agent keeping cookies; `EmailService` recorder):
  - sign in sets `tv_access` (`Path=/api; HttpOnly; SameSite=Lax`) and `tv_refresh` (`Path=/api/auth`); `/me` returns the member; `/admin/ping` 200.
  - ` Sadek@Example.com ` with the right password signs in.
  - wrong password → 401 with the same body as an unknown address.
  - 5 wrong passwords → the 6th try, even right, 423 with `minutesLeft` 15; an unknown address paused the same way.
  - refresh rotates; the replaced token sent again within 60 s → 401, and the new token still refreshes; the replaced token after 61 s (clock moved with `vi.setSystemTime`) → 401 and every session of the member ends.
  - sign out → `/me` 401, the refresh token is refused.
  - removed member with a valid access cookie → `/admin/ping` 401.
  - `password-link` answers 204 for a known and an unknown address, and sends one e-mail only for the known one; a second request makes the first link fail with 410; the link works once (second use 410) and not after 1 h (410); setting a password lifts a pause and ends the other sessions.
  - a `POST /api/auth/sign-in` with `Origin: https://autre-site.example` → 403.
  - the 11th auth request within a minute from one IP → 429.
  - a throttle row last updated 25 h ago is gone after the next sign-in attempt.
  - `password-link` answers 204 when the e-mail service throws, and the error is logged.
- [ ] **Step 2: Run, see them fail** — `pnpm --filter @tunivibe/api test:e2e`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, see them pass** — `pnpm --filter @tunivibe/api test && pnpm --filter @tunivibe/api test:e2e && pnpm --filter @tunivibe/api lint && pnpm --filter @tunivibe/api build`
- [ ] **Step 5: Commit** — `Sign team members in with tokens in cookies, and send password links`

---

### Task 7: The dashboard's client, session and guard

**Files:** Create `apps/dashboard/src/lib/api.ts`, `src/stores/session.ts`, tests `src/lib/__tests__/api.spec.ts`, `src/stores/__tests__/session.spec.ts`. Modify `src/router/index.ts` (+ its test), `env.d.ts` (`VITE_API_BASE_URL` already there), `package.json` (`@tunivibe/schemas`).

**Interfaces:**
- Produces `apiFetch<T>(path: string, init?: RequestInit): Promise<T>`: base `VITE_API_BASE_URL`, `credentials: 'include'`, JSON in and out; on 401 (except for `/auth/sign-in`, `/auth/refresh`, `/auth/password*`) calls `refreshSession()` once and retries; throws `ApiError { status: number; body: unknown }`.
- Produces `refreshSession(): Promise<boolean>`: inside `navigator.locks.request('tv-refresh', …)` when available; after waiting, first calls `/auth/me`; refreshes only if still signed out. Concurrent callers in one tab share one promise.
- Produces `useSessionStore()` with `member: Ref<TeamMember | null>`, `load(): Promise<void>` (once), `signIn(input: SignInInput)`, `signOut()`.
- Router: public routes `/connexion` (`name: 'connexion'`), `/mot-de-passe-oublie`, `/nouveau-mot-de-passe`, with `meta.public: true` and no side menu; every other route needs `session.member`, else `/connexion?suite=<fullPath>`. `safeNext(value: unknown): string` returns the value only if it starts with one `/` and not `//`, else `/commandes`.

- [ ] **Step 1: Write the failing tests**
  - `apiFetch` sends `credentials: 'include'`; on a 401 it refreshes then retries once; a second 401 throws.
  - two `apiFetch` calls hitting 401 at the same time cause **one** `/auth/refresh`.
  - the guard sends a signed-out visit of `/drops` to `/connexion?suite=/drops`; a signed-in visit passes.
  - `safeNext('/drops')` → `/drops`; `safeNext('https://autre-site.example')`, `safeNext('//autre-site.example')`, `safeNext(undefined)` → `/commandes`.
- [ ] **Step 2: Run, see them fail** — `pnpm --filter @tunivibe/dashboard test`
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, see them pass**
- [ ] **Step 5: Commit** — `Add the dashboard's API client, session and sign-in guard`

---

### Task 8: The sign-in pages and "Se déconnecter"

**Files:** Create `apps/dashboard/src/layout/AuthLayout.vue`, `src/views/SignInView.vue`, `ForgotPasswordView.vue`, `NewPasswordView.vue` (+ tests in `src/views/__tests__/`). Modify `App.vue` (public routes render `AuthLayout`, others `AdminLayout`), `layout/SideMenu.vue` and `layout/PhoneBars.vue` (name and "Se déconnecter"), their tests.

**Copy** (exact):

| Where | Text |
|-------|------|
| Sign-in title / subtitle | Connexion à l'admin / Réservé à l'équipe TUNIVIBE. |
| Fields / button / link | Adresse e-mail · Mot de passe · Se connecter · Mot de passe oublié ? |
| Wrong credentials | Connexion impossible. L'adresse e-mail ou le mot de passe n'est pas bon. Vérifie les deux, ou réinitialise ton mot de passe. |
| Paused | Trop d'essais. Réessaie dans {minutes} minutes. |
| Forgot: title / text / button / back | Mot de passe oublié / Indique ton adresse e-mail. Nous t'envoyons un lien pour choisir un nouveau mot de passe. / Envoyer le lien / Retour à la connexion |
| Forgot, sent | Vérifie tes e-mails. Si un compte utilise {e-mail}, nous lui avons envoyé un lien pour choisir un nouveau mot de passe. Le lien fonctionne pendant 1 heure. Pense à regarder dans les indésirables. · Renvoyer le lien |
| New password: title / hint / button | Choisis ton mot de passe / Au moins 12 caractères. / Enregistrer et me connecter |
| Link expired or used | Ce lien a expiré ou a déjà servi. · Demander un nouveau lien |
| Invalid e-mail / short password | Indique une adresse e-mail valide, par exemple nom@exemple.com. / Utilise au moins 12 caractères. |
| Side menu | {name} · Se déconnecter |

**Layout:** `AuthLayout` per the spec's sketch and the design's `Admin-sign-in-light`: two columns on a computer (red `--tv-accent` panel with `TUNIVIBE` at 160px in `--tv-on-action` and "Admin" in Sedgwick Ave 40px; form column centred, max 380px, gap 18px, title Archivo 600 28px, fields and button 52px high); below 900px the red panel becomes a band above the form (logo 64px).

- [ ] **Step 1: Write the failing tests:** wrong credentials show the message and keep the e-mail; 423 shows "Réessaie dans 15 minutes"; success goes to `suite` (or Commandes); invalid e-mail is caught by `signInSchema` before any request; the forgot page always shows the "Vérifie tes e-mails" text after sending; the new-password page sends `{ token, password }` and goes to Commandes, and on 410 shows "Ce lien a expiré ou a déjà servi." with a link to `/mot-de-passe-oublie`; the side menu shows the member's name and "Se déconnecter" calls `signOut` and opens `/connexion`.
- [ ] **Step 2: Run, see them fail**
- [ ] **Step 3: Implement**
- [ ] **Step 4: Run, see them pass** — `pnpm --filter @tunivibe/dashboard test && pnpm --filter @tunivibe/dashboard lint && pnpm --filter @tunivibe/dashboard build`
- [ ] **Step 5: Commit** — `Add the sign-in, forgotten password and new password pages`

---

### Task 9: Check by hand, document, finish

**Files:** Create `docs/modules/api-auth.md`, `docs/modules/api-email.md`, `docs/modules/dashboard-sign-in.md`, `docs/modules/schemas.md`. Modify `docs/modules/README.md`, `docs/architecture.md` (stack rows with installed versions; configuration rows for `AUTH_JWT_SECRET`, `DASHBOARD_URL`, `BREVO_API_KEY`, `EMAIL_FROM`, `TEST_DATABASE_URL`, with server values), `README.md` (the two team commands and `test:e2e`), `docs/features/team-sign-in.md` (Shipped), `docs/roadmap.md` (Done).

- [ ] **Step 1: Run everything** — `pnpm install && pnpm build && pnpm lint && pnpm test && pnpm --filter @tunivibe/api test:e2e` → all pass.
- [ ] **Step 2: By hand, in the browser pane** with `pnpm dev` and the API: `team:add` yourself; open the welcome link printed in the API terminal; choose a password; sign out; sign in; 5 wrong passwords show the pause; "Mot de passe oublié ?" prints a reset e-mail; the link works once; on a phone width the sign-in page shows the red band; `team:remove` ends access within 15 minutes (immediately for `/api/admin/*`).
- [ ] **Step 3: Write the docs; commit** — `Document team sign-in and mark it done`
