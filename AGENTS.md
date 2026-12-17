# AGENTS.md

## Design

- Figma file: https://www.figma.com/design/wr3Offab7YgXbXHKhlA4sj/Misc
- Figma file key: `wr3Offab7YgXbXHKhlA4sj`; working page: "Review Shell" (node id added once created)
- Palette source: CSS custom properties in `apps/web/src/app.css` (`:root` + dark media query)
- Theme file: `apps/web/src/app.css`
- Figma fields: research → ui-researcher · frames/prototype → canvas-designer · layout → ui-layout-engineer · type → type-designer · color → color-designer · a11y notes → a11y-designer · review notes → design-reviewer · Code Connect → app-bridge

## Integrations

- Backend contract docs: `docs/integrations/server.md` (server HTTP API), `packages/schema/src/index.ts` (pack format), `packages/api/src/index.ts` (typed client)
- Providers: the ZimaBoard server behind Cloudflare Tunnel + Access (`api.<domain>`), Claude API (chat, grading; called by `apps/server`), EAS (iPhone builds and updates), GitHub Releases (Mac updates)
- Plans: `docs/integrations/<provider>-plan.md` (template: `.claude/templates/integration-plan.md`; must be APPROVED before any integration work)
- Living docs: `docs/integrations/<provider>.md`

## Layers

Custom stack (no techne preset): Expo Router (React Native + web export) + Tauri + Hono on Node + valibot schema.

| Role | Paths | Pattern | Check |
| --- | --- | --- | --- |
| component | `apps/rev/src/components/`, `apps/rev/src/screens/*/` (markup only) | Function components; typed props; styles from `apps/rev/src/theme` tokens, no inline colors | `pnpm biome check <files> && pnpm --filter @review/rev check` |
| logic | `apps/rev/src/lib/`, `apps/rev/src/hooks/`, `apps/server/src/*.ts`, `packages/*/src/` | Plain TS modules and hooks; storage and fetch injected so they test without a device | `pnpm biome check <files> && pnpm -r check` |
| wiring | `apps/rev/src/app/` (routes), `apps/server/src/app.ts` (Hono routes) | Routes / handlers only: parse input, call one logic function, map errors to status | `pnpm -r check && pnpm build` |

**Contract format:** TypeScript types and signatures. Pack data types come only from `@review/schema`.
**Rules:** no new runtime dependencies without the PM's approval; every fetch handles abort and error; no `any`; server code is erasable-syntax TS run directly by Node ≥ 24 (import with `.ts` extensions, no enums/namespaces).
**QA:** unit `*.test.ts` beside source with Vitest; `packages/api` tests run the client against the real server app.

## QA

- Plan directory: `.qa/` (add to .gitignore)
- Default test budget per slice: 12
- Base branch: `main`

## Commands

- Install: `pnpm install`
- Analyze: `pnpm check` (Biome + tsc + the content pack check)
- Test: `pnpm test` · narrow: `pnpm --filter <pkg> exec vitest run <paths>`
- Build: `pnpm build`
- Dev: `pnpm --filter @review/rev web` · server: see `apps/rev/README.md` (local server with `ALLOWED_ORIGIN=http://localhost:8081`)

## Project conventions

- `apps/rev`: the Expo Router app (SDK 58) for iPhone and, as a web export in Tauri, the Mac. Tokens, components, routes and who owns what: `apps/rev/README.md`.
- `apps/desktop`: the Tauri 2 Mac shell around `apps/rev/dist`; releases through `.github/workflows/desktop-release.yml`.
- `apps/server`: the API on the ZimaBoard (Hono on Node 24, `node:sqlite`, packs on disk, device keys behind Cloudflare Access); see `docs/integrations/server.md`. Deploy: `docker compose up -d --build` in `/mnt/nvme/rev/review-shell`.
- `packages/schema`: the pack contract (valibot). The `content/` build imports and validates against it.
- `packages/grades`: the grade engine and `Course` types from ihatemygrades (final override, semester pages, estimated average), plus `CourseSchema`. Pure TS, no React.
- `packages/api`: typed `fetch` client for `apps/server`, shared by the iPhone and Mac apps. Its tests run it against the real server app.
- Progress: local-first event log on each device (AsyncStorage), synced to `node:sqlite` on the server.
- Content is authored with `content/` (its own CLAUDE.md and agent roster) and published to the server's packs folder. App sessions do not edit it.

## Hard rules

- AI calls go through the Anthropic SDK in `apps/server` (the key is in the board's `secrets/server.env`, never in the repo or an app).
- Never commit `.env`, tunnel or Access credentials, or lecture material (`content/courses/*/raw/` except `raw/notes/`, `.snapshot/`, `.prose/`, `ledger.prev.json`; see `content/.gitignore`).
- Never serve `<CODE>/agent/*` or `_src/*` pack files to the apps.
- Every route but `/health` and `/devices/pair` needs a paired device key; Cloudflare Access guards the hostname.

## Git

- Commits: agents (agents = subagents commit their own files, no push · user = nobody but the user commits)
- Format: Conventional Commits `<type>(<scope>): <summary>`; subagent trailer `Co-Authored-By: Claude <agent-name> <noreply@anthropic.com>`
- Branches: `<type>/<task-id>-<slug>`, created by the main agent only

## Behavior rules format

| ID  | Rule | Edge cases | Status |
| --- | ---- | ---------- | ------ |
