# review-shell

A fast, login-free study shell that loads modular course packs from Cloudflare R2. It offers docs, Anki-style cards, application practice, practice exams, and diagram questions graded by Claude, plus a course chat sidebar.

```
apps/web         Svelte 5 + Vite SPA (Cloudflare Pages)
apps/worker      API on Cloudflare Workers, calls the Claude API (docs/integrations/claude-api.md)
apps/agent       previous API on an always-on device, spawns `claude -p`; retired
packages/schema  Course pack contract (valibot), with a sample pack in fixtures/
infra/           cloudflared, R2 CORS/WAF, launchd/systemd templates
content/         course-pack sources, pack build and R2 publishing (see content/README.md)
```

Course content lives in `content/` (formerly the separate review-db folder). Its build validates packs against `packages/schema` and publishes them to R2; see `content/README.md`.

```bash
pnpm install
pnpm dev:web      # http://localhost:5173, serves the fixture pack at /packs
pnpm dev:worker   # http://localhost:8787/health (copy apps/worker/.dev.vars.example to .dev.vars)
pnpm check && pnpm test && pnpm build
```

Requires Node ≥ 24 and pnpm. `pnpm check` also validates every course pack in `content/`.
