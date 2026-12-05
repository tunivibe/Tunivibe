# Roadmap

> **Status:** Draft. Phases after Phase 0 will be planned once the [vision](vision.md) is written.
> **Last updated:** 2026-12-05

This is the list of **every feature**, grouped by phase, and the **only place** where a feature's status is written. Each feature links to its file in [features/](features/README.md).

## Statuses

| Status | Meaning |
|--------|---------|
| `Idea` | Proposed; its file has the Idea part |
| `Planned` | We decided to build it, in this phase |
| `Designed` | Its file has the Design part, approved |
| `In progress` | Being built |
| `Done` | Shipped; its file has the Shipped part |
| `Dropped` | We decided not to build it (keep the file, say why) |

## Phase 0 · Foundation

**Goal:** a working development environment for the store, the dashboard and the API.
**Status:** Done (2026-12-05)

- One repository for all apps (pnpm workspaces + Turborepo)
- Web store: Nuxt · Dashboard: Vue 3 + Vite · API: NestJS + Prisma · PostgreSQL in Docker
- Health check that proves all three apps reach the database
- Live API reference (`/api/docs`) and generated database diagram ([database.md](database.md))
- This documentation folder

## Phase 1 · *To be planned*

**Goal:** *to be written after the vision.*

| Feature | Used by | Status |
|---------|---------|--------|
| | | |

## Ideas not scheduled yet

Features we want to keep in mind but have not put in a phase.

| Feature | Used by | Status |
|---------|---------|--------|
| | | |
