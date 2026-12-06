# API: Photos

> **Location:** `apps/api/src/photos/` · **Features:** [features/hoodies.md](../features/hoodies.md) · **Last updated:** 2026-12-07

## Responsible for

- Receiving photos from the dashboard (`POST /api/admin/photos`, one per request): checking what the file really is, turning it upright, removing its hidden data (such as where it was taken), and writing it as WebP, 480, 960 and 1600px wide.
- Serving them to everyone (`GET /api/photos/<id>-960.webp`), kept by browsers for a year.
- Forgetting a photo that was sent but never saved with a hoodie, after 24 hours.

## Not responsible for

Deciding which hoodie a photo belongs to, or removing a hoodie's photos: [Hoodies](api-hoodies.md) does, with `PhotosService.removeFiles`.

## Depends on

[Database](api-database.md) (`Photo`), `sharp`.

| Variable | Meaning |
|----------|---------|
| `PHOTOS_DIR` | The folder where the files are kept |
| `API_PUBLIC_URL` | The API's own address, at the start of every photo's address |

## Watch out for

- **A fourth file, `<id>-master.webp`** (at most 2400px), is kept to make other sizes later. It is never served.
- **Photos are prepared one at a time** (a small queue in `PhotosService`), so that several large ones at once don't fill the server's memory.
- **The database changes first, then the files.** If removing a file fails, an unused file stays on the disk and the error is logged; a photo never loses its file.
- **Only the photo's own faults are called damaged** (`PhotoRefused`). A full disk or a missing folder is a 500, in the API's logs.
- **HEIC photos are refused:** `sharp` can't read them. iPhones send JPEG when the page asks for JPEG first.
- **The tests empty their photo folder.** `test/helpers/app.ts` refuses to run on a folder outside the system's temporary one.
