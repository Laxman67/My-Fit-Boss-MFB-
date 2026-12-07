# Architecture decisions

1. **Modular monolith.** One Go binary, one package per module under `internal/`. Split later if needed.
2. **Generic repository (`store.Repo[T]`).** Typed documents per module, every query scoped by `userId`.
3. **Idempotent offline writes.** Only workout sessions (keyed by `clientId`) and weight logs (upsert per date) are queued offline, so replay can never duplicate data.
4. **Foreground-only geofencing.** A pure PWA cannot reliably geofence in the background on iOS. Check-in is assisted (server validates distance + accuracy). Capacitor wrapper is the upgrade path; Angular code is reusable.
5. **Photos behind a `Storage` interface.** Local disk implementation ships; implement the interface for S3-compatible storage in production. Images are served via HMAC-signed URLs that expire in 10 minutes.
6. **Music.** Only user-supplied audio: local files (IndexedDB, device-only) or https URLs. No streaming-service integration.
7. **Tokens.** 15-min access JWT, rotating 30-day refresh token (stored hashed, TTL index). Tokens live in localStorage; mitigate XSS with a strict CSP at the web server before production.
8. **Client date/timezone.** "Today" is computed on the client and sent as `date` (+ `tz`) because the server clock is UTC.
9. **Deviation from spec:** `music_tracks` is its own collection (as specced); units setting is stored but the UI is metric-only for now.
