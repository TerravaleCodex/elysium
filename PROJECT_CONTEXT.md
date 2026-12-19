# Elysium — project context

Baseline: 2026-12-18, application v0.15.21 (commit `7d1260ec`).

Elysium is a personal application hub and installable web workspace. Each realm has its own interface. The public repository contains the application shell and public-safe assets; private user records belong in authenticated storage.

- Repository: [elysium](https://github.com/TerravaleCodex/elysium)
- Live: https://terravalecodex.github.io/elysium/
- `index.html`: hub, pinned applications, directory, settings, legacy shared workspace and route definitions.
- `apps/<realm>/index.html`: hosted app entrypoints; some retain shared shell/storage code. Inspect the app's own entrypoint before modifying the root shell.
- `sw.js`, `manifest.webmanifest`: shared offline shell, versioned caches and hub installation.
- Each hosted realm has an independent manifest under `apps/<realm>/manifest.webmanifest`, a stable app ID, direct launch URL, a transparent favicon and square Apple/manifest icons. The shared Elysium scope retains the Cerberus and hub navigation flows; backend account access and local data boundaries are unchanged.
- `backend/worker.js`, `wrangler.toml`: authenticated Cloudflare Worker/API and private R2 storage.
- `cerberus/index.html`: Discord-linked authentication/reconnection.
- `apps/avalon/account.js`, `apps/realm.js`: account and reusable realm helpers.

## Application map

| Realm | Purpose |
|---|---|
| Ataraxia | Owner-only check-ins and reflection. Ariadne at `ariadne/` displays separate, deliberately published posts for one approved Neon account. |
| Avalon | Reading library; separate personal progress, ratings and notes |
| Eden | Media vault; inbox, boards, pins and viewer |
| Asphodel | Journal; full-text editor, searchable library and mood year |
| Arcadia | Daily life and habits |
| Babylon | Link to the live Terravale V2 site |
| Styx | Wayfinder / maps and exploration (current directory route) |
| Naberius | Name generator (current directory route) |
| Zion | Streaming and creator links |
| Chronos | Calendar and reminders |
| Mammon | Personal and household finances |
| Asmodeus | Visual profile wardrobe and separate shared identity |
| Hypnos / Eir | Hosted sleep and health application routes |
| Paimon | Standalone Codex connection, currently no default hosted route |

## Data boundaries

Browser IndexedDB stores the shared workspace/media locally. Cloud snapshots use revision-checked server operations and private R2 for binary data with Neon-backed metadata/auth. Some apps use individual sync routes or realm helpers; do not assume every page uses the same schema or automatic sync. Cerberus gates authorised cloud access. Preserve per-account isolation in Avalon and other personal sections. Never embed user notes, photos, financial data or private records in public source. The existence of a hosted route does not prove its cloud integration is complete.

See [DEVELOPMENT.md](DEVELOPMENT.md) for release checks and [BACKLOG.md](BACKLOG.md) for remaining verification.

## Zion private sync
The owner-only /zion/private endpoint stores plans, creators and resources in private R2. Zion automatically reconciles records on launch, edits, reconnect and focus. Same-record conflicts pause sync. Public weekly publication and full workspace backup remain separate.

## Haruki public site
The independent viewer entrypoint is `haruki/index.html`. Keep future About, Lore, Gallery, Credits, Socials and Business pages in this directory with public-only navigation. Never load the studio shell or private workspace here. Shared week and graphics helpers live in `haruki/week.js`. The Worker serves only a separate R2 schedule at /haruki/schedule. Owner-authorised weekly replacements use revision and conditional writes. Changes including withdrawals require republishing the London week.

Chronos work and commute records respect booked leave dates and the day before the selected UK delivery bank holiday. Day and Clock show work/commute; Month, Week and Agenda omit them. Hypnos and Chronos share only the preferred sleep times through the owner-only, revision-checked /sleep/preference route. Actual sleep and dream logs stay in Hypnos.

Ataraxia uses `/ataraxia` and `/ataraxia/feed` with Cerberus owner verification, separate R2 objects and conditional writes. `/ariadne` accepts authenticated Neon JWTs only, scopes reads to the approved subject and filters expired posts. Revoking clears publications. No personal data is precached. Anchor can open from the cached shell. Saving requires connectivity.
