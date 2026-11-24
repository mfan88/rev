# review-shell

A fast, login-free study shell that loads modular course packs from Cloudflare R2. It offers docs, Anki-style cards, application practice, practice exams, and diagram questions graded by `claude -p`, plus a course chat sidebar.

```
apps/web         Svelte 5 + Vite SPA (Cloudflare Pages)
apps/agent       Hono API on an always-on device, spawns `claude -p` (Claude Max)
packages/schema  Course pack contract (valibot), with a sample pack in fixtures/
infra/           cloudflared, R2 CORS/WAF, launchd/systemd templates
```

Content is authored and synced from the local `review-db` folder, not from this repo.

```bash
pnpm install
pnpm dev:web      # http://localhost:5173, serves the fixture pack at /packs
pnpm dev:agent    # http://localhost:8787/health
pnpm check && pnpm test && pnpm build
```

Requires Node ≥ 24, pnpm, and on the agent device the `claude` CLI signed in to a Max account.
