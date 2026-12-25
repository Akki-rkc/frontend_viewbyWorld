# View By World web app

Angular 20 client for View By World.

## Local setup

```powershell
npm ci
npm start
```

The development proxy forwards `/api` to `http://127.0.0.1:8000`.

## Render static site

Create a Static Site from this repository. Set the build command to `npm ci && npm run build` and the publish directory to `dist/view-by-world/browser`. Add a rewrite from `/*` to `/index.html` with status `200`.

Set `VBW_API_ORIGIN` in the build environment to the backend origin, such as `https://view-by-world-api.onrender.com` (no trailing slash and no `/api` suffix). The build writes it into the public runtime config. Add this exact frontend origin to the backend's `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` settings.

Success and error notices dismiss automatically after three seconds and can be closed sooner with the visible close button. API errors show a useful server validation message when available and use a clear fallback for connection, session, permission, missing-item, rate-limit and server failures. The API interceptor now bootstraps a missing CSRF token and refreshes/retries a request once when Django specifically rejects a stale or missing CSRF token.

The Explore catalog shows animated skeleton cards while its request is pending. A failed catalog request has an inline Retry action that remains available after the short-lived toast closes. Empty results distinguish an active search/filter with no matches from a catalog with no approved photos; photographers can open Studio, and signed-out creators can start photographer registration. Render Free can still take 50 seconds or more to wake a sleeping backend, so the initial skeleton may remain visible during that platform delay.

The wider production status and recommended next improvements are in the [backend production roadmap](https://github.com/Akki-rkc/backend_viewbyWorld/blob/main/docs/PRODUCTION_ROADMAP.md).
