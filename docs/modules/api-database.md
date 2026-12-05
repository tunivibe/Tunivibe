# API: Database

> **Location:** `apps/api/src/prisma/`, `apps/api/prisma/` · **Last updated:** 2026-12-05

## Responsible for

- One shared Prisma client (`PrismaService`) for the whole API. Inject it in any service: `constructor(private readonly prisma: PrismaService) {}`
- The database schema (`prisma/schema.prisma`) and its migrations (`prisma/migrations/`).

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
- **`prisma7.config.ts`** is Prisma's config file (it loads `.env`). The name is what Prisma 7.10 generates and it is picked up automatically.
