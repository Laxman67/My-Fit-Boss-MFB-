# My Fit Boss

Installable fitness PWA: **Angular 19** (frontend) · **Go + chi** (REST API) · **MongoDB**.

## Run it

```bash
cp .env.example .env            # set JWT_SECRET (32+ chars)
docker compose up --build       # app: http://localhost:8081  api: :8080
```

Dev without Docker:

```bash
docker run -d -p 27017:27017 mongo:7
cd backend && go mod tidy && JWT_SECRET=$(openssl rand -base64 48) go run ./cmd/api
cd frontend && npm install && npm start     # http://localhost:4200 (proxies /api)
```

Tests: `cd backend && go test ./...` and `cd frontend && npm test` (needs Chrome).

**PWA install needs HTTPS** (localhost excepted). iPhone: Safari → Share → Add to Home Screen.

## Deploy free

Frontend on **Vercel**, API on **Render**, database on **MongoDB Atlas** (all free
tiers). Vercel proxies `/api/*` to Render, so there are no further code changes and no CORS.
Step-by-step guide: [`docs/DEPLOY.md`](docs/DEPLOY.md).
Config files: [`render.yaml`](render.yaml) and [`frontend/vercel.json`](frontend/vercel.json).

> Free Render services sleep after 15 minutes idle (~1 min cold start). Progress
> photos use MongoDB GridFS in this setup, so they survive restarts; all data lives
> in Atlas.

## Status (honest)

Verified here: Angular production build succeeds (312 kB initial, service worker generated).
**Not yet run:** the Go code was never compiled (no Go toolchain in the build sandbox) and no
test suite has been executed; nothing has run against a live MongoDB or on a real iPhone.
Expect to fix a few compile errors on first `go build`. Run `go mod tidy` first (creates go.sum).

| Phase | Built |
|---|---|
| 1 Foundation | Repo layout, Docker Compose, config, structured logs, `/healthz`, indexes, seeding |
| 2 Auth | Register/login, rotating refresh tokens, profile, onboarding (goal, split, targets, gym), export/delete account |
| 3 Workouts | Exercise library, split generator, custom builder, live tracker with rest timer, history, progression hints, offline drafts |
| 4 Nutrition | Seeded foods, custom foods, diet plans, meal checklist, macro maths, daily dashboard, 7-day report |
| 5 Progress | Weight logs + chart + goal + BMI, measurements, photo upload (private, signed URLs), side-by-side compare |
| 6 Attendance | Gyms + radius, foreground distance, check-in/out (server-validated), duration, history |
| 7 Music | Playlists, local files (device only) and https URLs, global player, lock-screen controls |
| 8 PWA/offline | Manifest, icons, service worker, IndexedDB queue (workouts, weight), auto-sync |
| 9 Production | CI workflow, Dockerfiles, OpenAPI sketch. **Still to do:** security review, e2e tests, S3 storage, monitoring, backups, CSP |

## Known limits

- Background geofencing and guaranteed background audio are not possible in a pure iOS PWA (see `docs/ADR.md`).
- Photos default to local disk behind a `Storage` interface; set `PHOTO_STORAGE=gridfs`
  to keep them in MongoDB (used by the free Render deployment), or implement S3/R2 for scale.
- Rate limiting is in-memory (single instance). Metric units only in the UI.
