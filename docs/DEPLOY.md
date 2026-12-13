# Deploy for free (Vercel + Render + MongoDB Atlas)

This repo is already wired for the free stack; no further code changes are needed:

| Piece | Platform | Free tier |
|---|---|---|
| Angular frontend | [Vercel](https://vercel.com) | Hobby, HTTPS + CDN |
| Go API | [Render](https://render.com) | Free Web Service (512 MB, sleeps after 15 min idle) |
| MongoDB | [MongoDB Atlas](https://www.mongodb.com/atlas) | M0, 512 MB |

Vercel proxies `/api/*` to Render. The browser only talks to the Vercel domain, so
there is no CORS setup and the existing `API_BASE = '/api/v1'` keeps working.

```
Browser ──► https://your-app.vercel.app
                │  /api/*  (Vercel rewrite / reverse proxy)
                ▼
        https://my-fit-boss-api.onrender.com  ──►  MongoDB Atlas
```

> Progress photos are stored in MongoDB via GridFS, so they persist across
> Render restarts and redeploys. They count toward the Atlas M0 512 MB quota.

---

## 0. Push the repo to GitHub

The local repo has no remote yet:

```bash
# create an empty repo on github.com first, then:
git remote add origin https://github.com/<you>/my-fit-boss.git
git add .
git commit -m "Add deployment config"
git push -u origin main
```

---

## 1. MongoDB Atlas (5 minutes)

1. Create a free **M0** cluster at <https://cloud.mongodb.com>.
2. **Database Access** → Add New Database User → password auth. Save the user/password.
3. **Network Access** → Add IP Address → **Allow access from anywhere** (`0.0.0.0/0`).
   Render's free instances use dynamic outbound IPs, so an allowlist will not work.
4. **Connect** → Drivers → copy the SRV string:
   `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`

If your password contains `@ : / ? # [ ] %`, URL-encode it (for example `@` → `%40`).

---

## 2. Render — deploy the API

### Option A: Blueprint (recommended)

1. Render Dashboard → **New** → **Blueprint** → connect the GitHub repo.
2. Render reads [`render.yaml`](../render.yaml) and asks for:
   - `MONGO_URI` → the Atlas SRV string from step 1
   - `ALLOWED_ORIGINS` → your Vercel URL, e.g. `https://my-fit-boss.vercel.app`
     (you can put a placeholder now and fix it after step 3)
3. Apply. The service is named `my-fit-boss-api`, so its URL is normally
   `https://my-fit-boss-api.onrender.com`. If the name was taken, note the real URL.
4. Wait for the Docker build and check:
   `https://my-fit-boss-api.onrender.com/healthz` → `{"status":"ok",...}`

`JWT_SECRET` is generated automatically. `PHOTO_STORAGE` is `gridfs`, so uploads
are kept in Atlas (not on Render's ephemeral disk).

### Option B: Manual Web Service

- **New** → **Web Service** → repo
- Language: **Docker**
- Root Directory: `backend`
- Dockerfile Path: `Dockerfile`
- Instance Type: **Free**
- Health Check Path: `/healthz`
- Environment variables:

| Key | Value |
|---|---|
| `MONGO_URI` | Atlas SRV string |
| `MONGO_DB` | `myfitboss` |
| `JWT_SECRET` | `openssl rand -base64 48` output |
| `ALLOWED_ORIGINS` | `https://your-app.vercel.app` |
| `PHOTO_STORAGE` | `gridfs` |
| `PHOTO_DIR` | `/tmp/photos` (unused with gridfs) |
| `LOG_LEVEL` | `info` |

Render injects `PORT` automatically; the API already reads it.

---

## 3. Vercel — deploy the frontend

1. Vercel Dashboard → **Add New** → **Project** → import the GitHub repo.
2. Configure:
   - **Root Directory**: `frontend`
   - **Framework Preset**: Angular (auto-detected)
   - Build/Output are read from [`frontend/vercel.json`](../frontend/vercel.json):
     `npm run build` → `dist/my-fit-boss/browser`
3. **Before deploying**, put your real Render URL in `frontend/vercel.json`
   (two places): replace `https://my-fit-boss-api.onrender.com` with the URL from
   step 2. Commit and push. (Or edit the file first and deploy after.)
4. Deploy and open `https://<project>.vercel.app`.
5. Go back to Render → Environment → set `ALLOWED_ORIGINS` to the exact Vercel
   origin (`https://<project>.vercel.app`, no trailing slash) and redeploy.

### Verify

```bash
curl https://<project>.vercel.app/api/v1/health
# {"status":"ok","time":"..."}   (first call can take ~60s while Render wakes)

curl https://<project>.vercel.app/api/v1/exercises
# 401 — expected, this route needs a bearer token
```

Then register an account in the UI and add a workout. The API seeds the exercise
and food libraries automatically on first boot.

### PWA install

Vercel serves HTTPS, which the PWA requires. On iPhone: Safari → Share →
Add to Home Screen. On Android/desktop Chrome: install from the address bar.

---

## Free-tier limits to expect

- **Cold starts**: Render sleeps after 15 minutes idle; the next request waits
  ~1 minute. Vercel's external proxy timeout is 120 s, so the first request still
  completes. To keep it warm, ping `/healthz` every 10 minutes with
  cron-job.org / UptimeRobot (uses ~720 of the 750 free instance hours/month).
- **750 instance hours/month** per Render workspace, shared by all free services.
- **512 MB RAM / 0.1 CPU** on the API.
- **512 MB storage** on Atlas M0. This includes GridFS progress photos, so keep
  an eye on it if you upload a lot of images.
- **Vercel Hobby** includes 100 GB bandwidth; the API traffic goes through it.

## Photos

Progress photos go through the `photos.Storage` interface. By default
`PHOTO_STORAGE=local` writes to disk (used by Docker Compose). On Render the
Blueprint sets `PHOTO_STORAGE=gridfs`, which stores the image chunks in MongoDB
under the `photos.files` / `photos.chunks` collections. This survives Render's
ephemeral disk, restarts and redeploys.

Deleting a photo or the whole account also removes the GridFS chunks. The only
trade-off is that photos use the same 512 MB Atlas M0 quota as app data; the
browser downscales uploads to 1600 px JPEG first. If you outgrow that, the same
interface can be implemented with S3-compatible storage such as Cloudflare R2
(10 GB free).

> Switching an existing deployment from local storage to `gridfs` does not migrate
> photos that are already on disk. On a fresh Render deploy there are none, so this
> only matters if you are changing an already-running instance.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `database unavailable` / health check fails | Atlas Network Access must allow `0.0.0.0/0`; check the URI password is URL-encoded |
| API 502/504 on the first request | Render cold start; retry after ~60 s |
| `invalid or expired token` right after login | `JWT_SECRET` changed between deploys; log in again |
| CORS error calling the API directly | `ALLOWED_ORIGINS` must exactly match the browser origin, comma-separated, no trailing slash |
| Vercel build fails on Node version | Project Settings → Node.js Version → 22.x |
| Changes not showing on the PWA | Service worker update; reload twice or clear site data. `ngsw-worker.js`/`ngsw.json` are already sent `no-cache` |
| `go mod tidy` fails in Docker | Confirm `backend/go.sum` is committed and up to date (`cd backend && go mod tidy && git add go.sum`) |

## Local equivalent

```bash
cp .env.example .env   # set JWT_SECRET
docker compose up --build
# app: http://localhost:8081, api: http://localhost:8080
```
