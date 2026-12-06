# TUNIVIBE Platform

The TUNIVIBE clothing brand platform, in one repository:

| App | Folder | Stack | Dev URL |
|-----|--------|-------|---------|
| Web store (customers) | `apps/web` | Nuxt 4, Vue 3, Pinia | http://localhost:3000 |
| Admin dashboard | `apps/dashboard` | Vue 3 + Vite, Vue Router, Pinia, Vitest | http://localhost:5173 |
| API | `apps/api` | NestJS 12, Prisma 7, PostgreSQL 18 | http://localhost:4000/api |

The workspace uses **pnpm** workspaces and **Turborepo** to run tasks across all apps.

**Documentation** (vision, roadmap, features, modules, specs, decisions) lives in [`docs/`](docs/README.md).

## Requirements

- Node.js 26 (LTS), see `.node-version`
- pnpm 12 (`brew install pnpm`)
- Docker Desktop (runs PostgreSQL)

## First-time setup

```bash
pnpm install                                   # installs all apps, generates the Prisma client
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/dashboard/.env.example apps/dashboard/.env
pnpm db:up                                     # starts PostgreSQL in Docker
```

## Everyday commands

Run these from the repository root.

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Starts the API, web store and dashboard together |
| `pnpm dev:api` / `pnpm dev:web` / `pnpm dev:dashboard` | Starts one app |
| `pnpm build` | Builds every app |
| `pnpm lint` | Lints every app |
| `pnpm test` | Runs unit tests (API and dashboard) |
| `pnpm db:up` / `pnpm db:down` | Starts / stops PostgreSQL |
| `pnpm db:migrate` | Creates and applies a Prisma migration after editing `apps/api/prisma/schema.prisma` |
| `pnpm db:studio` | Opens Prisma Studio to browse the database |

The live API reference is at http://localhost:4000/api/docs while the API runs. `GET http://localhost:4000/api/health` reports whether the API and the database are up. The home pages of the web store and the dashboard show the same status, as a check that everything is wired together.

## Configuration

Each app reads its own `.env` file (see the `.env.example` next to it):

- `apps/api/.env`: `PORT`, `DATABASE_URL`, `CORS_ORIGINS` (the store and dashboard URLs allowed to call the API)
- `apps/web/.env`: `NUXT_PUBLIC_API_BASE`
- `apps/dashboard/.env`: `VITE_API_BASE_URL`

The database credentials in `docker-compose.yml` and `.env.example` are for local development only.

## Notes

- Work happens on `develop`; `production` is what's live. Start each piece of work on its own branch from `develop`. See [D-012](docs/decisions.md#d-012--two-long-lived-branches-production-and-develop).
- `pnpm` only runs install scripts for packages listed under `allowBuilds` in `pnpm-workspace.yaml` (currently esbuild and Prisma). If an install fails with `ERR_PNPM_IGNORED_BUILDS`, check the package and approve it with `pnpm approve-builds <package>`.
- TypeScript is pinned to 6.0 in every app: TypeScript 7 is not yet supported by `vue-tsc` and the ESLint TypeScript parser.
- The Prisma CLI is pinned to 7.x to match `@prisma/client`. npm's `latest` tag for `prisma` currently points at an 8.0 release candidate.
