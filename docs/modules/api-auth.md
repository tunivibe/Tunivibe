# API: Team sign-in

> **Location:** `apps/api/src/auth/`, `src/team/`, `src/cli/team.ts`, `src/admin/`, `src/config/` · **Features:** [features/team-sign-in.md](../features/team-sign-in.md) · **Last updated:** 2026-12-06

## Responsible for

- Signing team members in and out with two cookies ([D-022](../decisions.md#d-022--team-sign-in-uses-tokens-jwt)): `tv_access`, a JWT valid 15 minutes (`Path=/api`), and `tv_refresh`, valid 30 days and replaced at each use (`Path=/api/auth`). Both are `HttpOnly` and `SameSite=Lax`, and `Secure` when `NODE_ENV=production`.
- The routes under `/api/auth/*`: sign-in, refresh, sign-out, me, password-link and password. Details are in `/api/docs`.
- Pausing an address for 15 minutes after 5 wrong passwords, and limiting `/api/auth/*` to 10 requests a minute per IP.
- Password links: a welcome link valid 7 days, a reset link valid 1 hour. Each works once, and a new link makes the older ones unusable.
- Adding and removing team members from the server's command line (`team:add`, `team:remove`).
- Protecting every dashboard route: `TeamMemberGuard` on `/api/admin/*` (for now only `GET /api/admin/ping`).
- Checking the settings at startup (`src/config/env.ts`): the API refuses to start without a valid `AUTH_JWT_SECRET`.

## Not responsible for

- Sending e-mails ([E-mail](api-email.md)).
- The rules for valid input ([schemas](schemas.md)): this module only applies them.
- Customer accounts (Phase 2) and team roles (Phase 4): every team member can do everything.

## Depends on

[Database](api-database.md) (`TeamMember`, `TeamSession`, `PasswordLink`, `SignInThrottle`), [E-mail](api-email.md), `@tunivibe/schemas`, `@nestjs/jwt`, `@nestjs/throttler`, `cookie-parser`.

| Variable | Meaning |
|----------|---------|
| `AUTH_JWT_SECRET` | Signs the access tokens; at least 32 characters |
| `DASHBOARD_URL` | The dashboard's address: links in e-mails, and the only `Origin` allowed to call `/api/auth/*` |

## Watch out for

- **New dashboard routes go under `/api/admin/`** and use `@UseGuards(TeamMemberGuard)`. The guard checks the database on every request, so a removed member is shut out at once, without waiting for the token to expire. It also refuses (403) any request, `GET` included, whose `Origin` isn't `DASHBOARD_URL`: the store shares the site, so the team's cookies would travel with its requests too.
- **Same answer for every failure.** A wrong password and an unknown address both give 401, and both take the same time (an unknown address is checked against a fixed dummy hash). The password-link route always answers 204. Keep it that way: any difference tells strangers which addresses have an account.
- **A replayed refresh token ends every session of that member**, unless it is the one replaced less than 60 seconds ago (two tabs, or a lost reply), which is quietly refused without clearing the cookies (`ReplacedTokenException`). Of two renewals arriving at the same moment, only one replaces the token: the update is conditional on the token still being the current one.
- **Pauses are counted per typed address** (its SHA-256 hash in `SignInThrottle`), so a pause doesn't reveal whether the address has an account. The count is incremented in the database, so wrong passwords sent at the same time all count. Choosing a new password lifts it, and rows unused for 24 hours are deleted.
- **`SameOriginGuard`** refuses (403) a `POST` to `/api/auth/*` whose `Origin` isn't `DASHBOARD_URL`. `GET` requests, and requests with no `Origin` (curl, tests), are let through: browsers always send `Origin` with a `POST`.
- **The commands run the compiled API** (`nest build && node dist/cli/team.js`), because NestJS needs decorator data that tsx can't produce. Run them from the repository root:
  `pnpm --filter @tunivibe/api team:add --name "Prénom Nom" --email adresse@exemple.com` and `... team:remove --email adresse@exemple.com`.
  Running `team:add` again for a member who hasn't chosen a password yet sends a new welcome link (the old one stops working). If the e-mail can't be sent, the command says so in French and the account is kept. Removing a member disables the account, ends its sessions and its unused links; it deletes nothing.
- **Behind Caddy on the server**, Express must trust exactly one proxy hop (`app.set('trust proxy', 1)`, not `true`, so `X-Forwarded-For` can't be forged), or every visitor shares one throttle counter. This is left to the "Going live" feature ([architecture](../architecture.md#hosting)).
