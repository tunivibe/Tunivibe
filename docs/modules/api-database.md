# API: Database

> **Location:** `apps/api/src/prisma/`, `apps/api/prisma/`, `apps/api/src/seed/`, `apps/api/src/cli/seed.ts` · **Last updated:** 2026-12-12

## Responsible for

- One shared Prisma client (`PrismaService`) for the whole API. Inject it in any service: `constructor(private readonly prisma: PrismaService) {}`
- The database schema (`prisma/schema.prisma`) and its migrations (`prisma/migrations/`).
- The demo catalogue for a local database (`pnpm db:seed`, `src/seed/demo.ts`).

## Not responsible for

Business rules. Feature modules use `PrismaService` and own their own queries.

## Depends on

`DATABASE_URL` (PostgreSQL connection string). Locally, PostgreSQL runs in Docker: `pnpm db:up`.

## Watch out for

- **After editing `schema.prisma`, run `pnpm db:migrate`.** It creates and applies a migration, regenerates the Prisma client, and regenerates [database.md](../database.md).
- **Write a `///` comment on every model and field.** It becomes the description in `database.md`.
- **The generated client** (`src/generated/prisma/`) is not committed; `pnpm install` regenerates it.
- **The API starts even when the database is down.** The client connects on the first query, so [`/api/health`](api-health.md) can report the problem.
- **Prisma CLI and `@prisma/client` must stay on the same version** (see [D-008](../decisions.md#d-008--prisma-cli-pinned-to-7x)).
- **The demo catalogue** (`pnpm db:seed`) refuses any `DATABASE_URL` that isn't on this computer (`localhost`, `127.0.0.1`, `[::1]`), and fills only an empty catalogue: `--reset` deletes every hoodie, drop and photo (files included) first, never the team or the colours. It writes its photos through the API's own photo writer into `PHOTOS_DIR`, drawn in each colour or taken from `--photos <folder>`; a picture used several times is prepared once and its files copied. Its content covers what the store has to show: the drop out and the one announced, an earlier drop, sold-out pieces, a hoodie sold out in black M but not in white M, an 80-character name and line, drafts. `test/seed.e2e-spec.ts` checks it against the store's routes: **when a change to the schema or the store breaks it, update `demo.ts`**.
- **`prisma7.config.ts`** is Prisma's config file (it loads `.env`). The name is what Prisma 7.10 generates and it is picked up automatically.
