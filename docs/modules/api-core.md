# API: Core

> **Location:** `apps/api/src/main.ts`, `src/app.setup.ts`, `src/app.module.ts` · **Last updated:** 2026-12-06

## Responsible for

- Starting the API (`main.ts`) on `PORT`.
- App-wide HTTP settings (`app.setup.ts`): the `/api` prefix on every route, CORS (only the addresses in `CORS_ORIGINS` may call the API from a browser, with their cookies), reading cookies (`cookie-parser`), and the live API reference at `/api/docs`.
- Loading configuration from `apps/api/.env`, checking it (`src/config/env.ts`: the API refuses to start when a required setting is missing), and importing every module (`app.module.ts`).

## Not responsible for

Any business logic. Each feature gets its own module.

## Depends on

| Variable | Meaning |
|----------|---------|
| `PORT` | Port to listen on (default `4000`) |
| `CORS_ORIGINS` | Comma-separated browser addresses allowed to call the API |
| `API_DOCS` | `true` forces the API reference on; it is on by default except when `NODE_ENV=production` |

## Watch out for

- **Services read settings through `ENV`** (`@Inject(ENV)`, from the global `EnvModule`), already checked, never through `process.env`. A new setting goes in `readEnv()` in `src/config/env.ts`.
- **New settings go in `app.setup.ts`, not `main.ts`.** The end-to-end tests call `configureApp()`, so the tests and the real API stay the same.
- **Imports end in `.js`** (for example `./app.module.js`) even though the files are `.ts`: the API uses ES modules.
- **The Swagger build plugin** documents request and response classes in `*.dto.ts` files automatically. Add `/** ... */` comments above fields and they show up in `/api/docs`.
- **To add a module:** `pnpm --filter @tunivibe/api exec nest g resource <name>`, then write its page here in `docs/modules/`.
