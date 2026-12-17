# review-shell

rev: a login-free study app for iPhone and Mac. It offers docs, Anki-style cards, application practice, practice exams and diagram questions graded by Claude, plus a course chat, all from course packs served by a home server (a ZimaBoard).

```
apps/rev         Expo Router app: iPhone, and the web export the Mac app wraps
apps/desktop     Tauri 2 Mac shell around the apps/rev web export
apps/server      API on the ZimaBoard (Hono on Node 24, SQLite, packs on disk); docs/integrations/server.md
packages/api     typed client for apps/server, shared by both apps
packages/schema  course pack contract (valibot), with a sample pack in fixtures/
packages/grades  grade calculator engine
content/         course-pack tools and agents (see content/README.md)
infra/           Dockerfiles, backups, systemd units
```

```bash
pnpm install
pnpm --filter @review/rev web   # the app in a browser (set ALLOWED_ORIGIN on the server for its origin)
pnpm check && pnpm test && pnpm build
```

Requires Node ≥ 24 and pnpm. The server runs with `docker compose up -d --build` on the board.
