# AGENTS.md

## Design

- Figma file: https://www.figma.com/design/wr3Offab7YgXbXHKhlA4sj/Misc
- Figma file key: `wr3Offab7YgXbXHKhlA4sj`; working page: "Review Shell" (node id added once created)
- Palette source: CSS custom properties in `apps/web/src/app.css` (`:root` + dark media query)
- Theme file: `apps/web/src/app.css`
- Figma fields: research → ui-researcher · frames/prototype → canvas-designer · layout → ui-layout-engineer · type → type-designer · color → color-designer · a11y notes → a11y-designer · review notes → design-reviewer · Code Connect → app-bridge

## Integrations

- Backend contract: `packages/api/src/index.ts` (typed client for every server route), `packages/schema/src/index.ts` (pack format). The server is in the private `mfan88/rev-backend` repo.
- Providers: the ZimaBoard server behind Cloudflare Tunnel + Access (`api.<domain>`), Claude API (chat, grading; called by the server), EAS (iPhone builds and updates), GitHub Releases (Mac updates)
- Plans: `docs/integrations/<provider>-plan.md` (template: `.claude/templates/integration-plan.md`; must be APPROVED before any integration work)
- Living docs: `docs/integrations/<provider>.md`

## Layers

Custom stack (no techne preset): Expo Router (React Native + web export) + Tauri + valibot schema.

| Role | Paths | Pattern | Check |
| --- | --- | --- | --- |
| component | `apps/rev/src/components/`, `apps/rev/src/screens/*/` (markup only) | Function components; typed props; styles from `apps/rev/src/theme` tokens, no inline colors | `pnpm biome check <files> && pnpm --filter @review/rev check` |
| logic | `apps/rev/src/lib/`, `apps/rev/src/hooks/`, `packages/*/src/` | Plain TS modules and hooks; storage and fetch injected so they test without a device | `pnpm biome check <files> && pnpm -r check` |
| wiring | `apps/rev/src/app/` (routes) | Routes only: read params, render one screen | `pnpm -r check && pnpm build` |

**Contract format:** TypeScript types and signatures. Pack data types come only from `@review/schema`.
**Rules:** no new runtime dependencies without the PM's approval; every fetch handles abort and error; no `any`; `packages/*` stay erasable-syntax TS (`.ts` imports, no enums/namespaces), because the server runs them directly on Node ≥ 24.
**QA:** unit `*.test.ts` beside source with Vitest. rev-backend runs `packages/api` against the real server.

## QA

- Plan directory: `.qa/` (add to .gitignore)
- Default test budget per slice: 12
- Base branch: `main`

## Commands

- Install: `pnpm install`
- Analyze: `pnpm check` (Biome + tsc)
- Test: `pnpm test` · narrow: `pnpm --filter <pkg> exec vitest run <paths>`
- Build: `pnpm build`
- Dev: `pnpm --filter @review/rev web` · a local server: see rev-backend's README (`ALLOWED_ORIGIN=http://localhost:8081`)

## Project conventions

- `apps/rev`: the Expo Router app (SDK 58) for iPhone and, as a web export in Tauri, the Mac. Tokens, components, routes and who owns what: `apps/rev/README.md`.
- `apps/desktop`: the Tauri 2 Mac shell around `apps/rev/dist`; releases through `.github/workflows/desktop-release.yml`.
- `packages/schema`: the pack contract (valibot). rev-backend's pack build validates against a copy of it.
- `packages/grades`: the grade engine and `Course` types from ihatemygrades (final override, semester pages, estimated average), plus `CourseSchema`. Pure TS, no React.
- `packages/api`: typed `fetch` client for the server, shared by the iPhone and Mac apps.
- Progress: local-first event log on each device (AsyncStorage), synced to the server.
- Course content is never in this repo: the apps download it from the server.

## Hard rules

- No secrets in the apps or the repo: AI calls and keys stay on the server.
- Never commit `.env`, tunnel or Access credentials, or any course material.
- Every route but `/health` and `/devices/pair` needs a paired device key; Cloudflare Access guards the hostname.

## Git

- Commits: agents (agents = subagents commit their own files, no push · user = nobody but the user commits)
- Format: Conventional Commits `<type>(<scope>): <summary>`; subagent trailer `Co-Authored-By: Claude <agent-name> <noreply@anthropic.com>`
- Branches: `<type>/<task-id>-<slug>`, created by the main agent only

## Behavior rules format

| ID  | Rule | Edge cases | Status |
| --- | ---- | ---------- | ------ |
