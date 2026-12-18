# Elysium — development and deployment

1. Check current `main` head and targeted app entrypoint. For Asmodeus, inspect `studio.js` and `studio.css`; for Eden, check `viewer.js`, `viewer.css` and `board-controls.css`. For shared navigation, inspect root routes and realm exit controls.
2. Make scoped edits. Many realm pages contain inherited inline shell code, so check for conflicting legacy selectors, globals and event handlers. Do not replace the persistence layer to change presentation.
3. Check JavaScript syntax (e.g. `node --check` on extracted inline scripts or standalone files). Run available focused tests. Where possible verify actual interaction on desktop, tablet and phone widths. Use unsaved or isolated test data; avoid writing real personal records as a smoke test.
4. For a UI release, update the affected route/asset cache version and root visible build version as appropriate; bump `sw.js` cache when required. Keep offline fallback and same-origin paths working. Documentation-only commits need no app version bump.
5. Commit related changes together on authorised branch. For Pages changes verify that the requested build actually loads after publication, with one proportionate check or a bounded retry. If publication is pending, say so.
6. Worker deployment is handled separately by `.github/workflows/deploy-worker.yml` for `backend/**` and `wrangler.toml` (or authorised manual dispatch). Do not redeploy the API for a UI-only change.

## Storage/auth
- Local persistence first; cloud sync must show confirmation or a visible pending/failure state. Retain optimistic revision checks; never silently overwrite a newer cloud snapshot.
- Use existing authenticated endpoints and account context. Never store OAuth tokens in public files or weaken ownership checks. Keep R2 private and preserve media/snapshot compatibility.
- Test sync logic with isolated fixtures where possible. Distinguish a simulated successful receipt from real cloud verification.
- Do not run data migrations, restores or destructive cleanup merely to verify styling.

Report the changed files/version, tests performed, commit/deployment and any remaining uncertainty. Keep history in Git; update this documentation only for meaningful changes.
