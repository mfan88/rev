# rev

A login-free study app for iPhone and Mac: course docs, Anki-style cards, application practice, practice exams, diagram questions graded by Claude, a course tutor and a grade calculator. It reads course packs from a small home server and keeps a full offline copy on each device.

```
apps/rev         Expo Router app: iPhone, and the web export the Mac app wraps
apps/desktop     Tauri 2 Mac shell around the apps/rev web export, with in-app updates
packages/api     typed client for the server
packages/schema  course pack contract (valibot), with a sample pack in fixtures/
packages/grades  grade calculator engine
```

The server (Hono on Node, SQLite) runs on the owner's own hardware and is not part of this repo. No course material is included.

```bash
pnpm install
pnpm --filter @review/rev start    # iOS (Expo Go or a dev build), or `w` for web
pnpm check && pnpm test && pnpm build
```

Requires Node 24 and pnpm. Mac releases: `apps/desktop/README.md`.
