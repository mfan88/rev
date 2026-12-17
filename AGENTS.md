# AGENTS.md

## Design

- Figma file: https://www.figma.com/design/wr3Offab7YgXbXHKhlA4sj/Misc
- Figma file key: `wr3Offab7YgXbXHKhlA4sj`; working page: "Review Shell" (node id added once created)
- Palette source: CSS custom properties in `apps/web/src/app.css` (`:root` + dark media query)
- Theme file: `apps/web/src/app.css`
- Figma fields: research → ui-researcher · frames/prototype → canvas-designer · layout → ui-layout-engineer · type → type-designer · color → color-designer · a11y notes → a11y-designer · review notes → design-reviewer · Code Connect → app-bridge

## Integrations

- Backend contract docs: `docs/integrations/agent-api.md` (agent HTTP API), `packages/schema/src/index.ts` (pack format)
- Providers: Cloudflare R2 (packs), Cloudflare Workers + D1 (agent API at `api.<domain>`, no login), Claude API (chat, grading)
- Plans: `docs/integrations/<provider>-plan.md` (template: `.claude/templates/integration-plan.md`; must be APPROVED before any integration work)
- Living docs: `docs/integrations/<provider>.md`

## Layers

Custom stack (no techne preset): Svelte 5 SPA + Hono on Node + valibot schema.

| Role | Paths | Pattern | Check |
| --- | --- | --- | --- |
| component | `apps/web/src/components/`, `apps/web/src/routes/<Route>.svelte` (markup only) | Svelte 5 runes component; typed `$props()`; scoped `<style>` using `app.css` tokens, no inline colors | `pnpm biome check <files> && pnpm --filter @review/web check` |
| logic | `apps/web/src/lib/`, `apps/agent/src/*.ts`, `packages/schema/src/` | Plain TS modules / `.svelte.ts` rune stores; agent modules are pure functions + `runClaude()` | `pnpm biome check <files> && pnpm -r check` |
| wiring | `apps/web/src/App.svelte` (route table), `apps/agent/src/index.ts` (Hono routes) | Route table / handlers only: parse input, call one logic function, map errors to status | `pnpm -r check && pnpm build` |

**Contract format:** TypeScript types and signatures. Pack data types come only from `@review/schema`.
**Rules:** no new runtime dependencies without the PM's approval (bundle budget: initial JS ≤ 30 KB gzip; each route lazy-loaded); every fetch handles abort and error; no `any`; agent never gives claude write or Bash tools; agent code is erasable-syntax TS run directly by Node ≥ 24 (import with `.ts` extensions, no enums/namespaces).
**QA:** unit `*.test.ts` beside source with Vitest · component tests only for interactive study widgets · e2e Playwright in `e2e/` for: card session re-queue, diagram upload → feedback, exam submit.

## QA

- Plan directory: `.qa/` (add to .gitignore)
- Default test budget per slice: 12
- Base branch: `main`

## Commands

- Install: `pnpm install`
- Analyze: `pnpm check` (Biome + tsc + svelte-check)
- Test: `pnpm test` · narrow: `pnpm --filter <pkg> exec vitest run <paths>`
- Build: `pnpm build`
- Dev: `pnpm dev:web` (serves fixture pack at /packs) · `pnpm dev:worker` (wrangler; needs `apps/worker/.dev.vars`)

## Project conventions

- `apps/rev`: the Expo Router app (SDK 58) for iPhone and, as a web export in Tauri, the Mac. Tokens, components, routes and who owns what: `apps/rev/README.md`.
- `apps/web`: Svelte 5 + Vite SPA, hash router in `src/lib/router.svelte.ts`, packs fetched from `VITE_PACKS_URL` (R2 custom domain). Deployed to Cloudflare Pages.
- `apps/server`: the API on the ZimaBoard (Hono on Node 24, `node:sqlite`, packs on disk, device keys behind Cloudflare Access). Replaces `apps/worker`; see `docs/integrations/server.md`. Deploy: `docker compose up -d --build` in `/mnt/nvme/rev/review-shell`.
- `apps/agent`: Hono API on the always-on device: `/health /chat /grade /progress /reload`. Spawns `claude -p` (Claude Max, not the API) through a FIFO queue. Exposed via cloudflared at `api.<domain>`, behind Cloudflare Access.
- `packages/schema`: the pack contract (valibot). The `content/` build imports and validates against it.
- `packages/grades`: the grade engine and `Course` types from ihatemygrades (final override, semester pages, estimated average), plus `CourseSchema`. Pure TS, no React.
- `packages/api`: typed `fetch` client for `apps/server`, shared by the iPhone and Mac apps. Its tests run it against the real server app.
- Progress: local-first IndexedDB event log in the browser, synced to `node:sqlite` on the agent.
- Content is authored in `content/` (its own CLAUDE.md and agent roster) and published to R2. App sessions do not edit it.

## Hard rules

- AI calls go through the Anthropic SDK in `apps/worker` (the key is a Worker secret, never in the repo or browser). The retiring `apps/agent` uses `claude -p`. See `docs/integrations/claude-api.md`.
- Never commit `.env`, R2 credentials, tunnel credentials, or lecture material (`content/courses/*/raw/` except `raw/notes/`, `.snapshot/`, `.prose/`, `ledger.prev.json`; see `content/.gitignore`).
- Never expose `<CODE>/agent/*` pack files to the browser.
- No authentication: the agent API is public. CORS limits browser reads to the web app, and the Anthropic key's spending limit caps cost.

## Git

- Commits: agents (agents = subagents commit their own files, no push · user = nobody but the user commits)
- Format: Conventional Commits `<type>(<scope>): <summary>`; subagent trailer `Co-Authored-By: Claude <agent-name> <noreply@anthropic.com>`
- Branches: `<type>/<task-id>-<slug>`, created by the main agent only

## Behavior rules format

| ID  | Rule | Edge cases | Status |
| --- | ---- | ---------- | ------ |
