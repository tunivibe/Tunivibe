# API: Health

> **Location:** `apps/api/src/health/` · **Last updated:** 2026-12-05

## Responsible for

`GET /api/health`: tells whether the API is running and can reach the database (`status: ok | degraded`, `database: up | down`). Full details in the API reference (`/api/docs`).

## Not responsible for

Checking anything other than the database (payment or email providers, for example), for now.

## Depends on

[Database](api-database.md).

## Watch out for

- **It always answers `200`, even when the database is down.** Hosting platforms usually expect an error code when something is wrong. When we deploy, return `503` for `degraded`, or switch to `@nestjs/terminus`.
- **The store and the dashboard home pages use it** to show that everything is connected.
