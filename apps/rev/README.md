# rev (apps/rev)

The Expo Router app for iPhone and, as a web export inside Tauri, the Mac (Linear POO-113).
Expo SDK 58, React Native 0.88, React 19.3. Design source: the [Review Mobile Figma](https://www.figma.com/design/yvh2x5mvgoOiIRVjWoLGbY/Review-Mobile).

## Commands

Run from the repo root (on the ZimaBoard, inside `node:24-slim` as uid 1000; there is no host node).

| What | Command |
| --- | --- |
| Type check | `pnpm --filter @review/rev check` |
| Unit tests (plain TS in `src/lib`) | `pnpm --filter @review/rev test` |
| Web export (what CI builds, what Tauri will wrap) | `pnpm --filter @review/rev build` |
| Dev server | `pnpm --filter @review/rev start` (iOS with Expo Go or a dev build, web with `w`) |
| Add a dependency | `cd apps/rev && pnpm exec expo install <pkg>` (keeps versions on SDK 58) |

`EXPO_PUBLIC_API_URL` points the app at another server, e.g. a local one:

```sh
# a scratch server with a copy of the packs, never the live data dir
mkdir -p /tmp/revdata && cp -r /mnt/nvme/rev/data/packs /tmp/revdata/
# in a rev-backend checkout:
DATA_DIR=/tmp/revdata ALLOWED_ORIGIN=http://localhost:8081 PORT=8791 node apps/server/src/index.ts
DATA_DIR=/tmp/revdata node apps/server/src/cli.ts pair      # prints a pairing code
EXPO_PUBLIC_API_URL=http://localhost:8791 pnpm --filter @review/rev start
```


## Offline

A paired device keeps a full copy of every course pack (`src/lib/content-mirror.ts`): AsyncStorage
on iOS (`mirror-store.ts`), IndexedDB on the Mac (`mirror-store.web.ts`). Right after pairing it
downloads everything (Home shows "Saving courses for offline · n of m"). After that,
`src/lib/background-sync.tsx` syncs on launch and on every reconnect (`src/lib/reconnect.ts`:
foreground, the browser's `online` event, or a sync that succeeds after failing). A sync reads
`GET /sync/manifest`, fetches only files whose SHA-256 changed and deletes files the server no
longer has; while one fails it retries after 30 s, doubling to 5 min. Screens always read the
device copy. The same component pushes and pulls review progress, and the grades store syncs on
the same reconnect signal. The queue of reviews made offline is the one in `src/lib/progress.ts`.
The same store keeps per-course, per-day tallies of answers, right answers and an estimate of
time studied (`src/lib/study-stats.ts`), which feed the desktop course overview's Accuracy and
Time studied cards. Time studied counts the gaps between answers inside a sitting, since nothing
records how long a screen is open; a store made before the tallies rebuilds them once from the
server's whole log.
Grades keep their own queue in `screens/grades/store.tsx`.

## iPhone build (EAS)

`eas.json` has three profiles, all pointing at `https://api.zuxi.me`:

- `preview` is an internal (ad hoc) build that installs on registered iPhones.
- `simulator` is a build for the iOS Simulator.
- `production` is for TestFlight and the App Store. Its build number goes up by itself and is
  stored on EAS (`appVersionSource: remote`).

Steps that need Marcus's accounts, run from `apps/rev`:

```sh
npx eas-cli login                       # Expo account
npx eas-cli init                        # creates the EAS project, writes extra.eas.projectId to app.json
npx eas-cli device:create               # register the iPhone (preview builds only)
npx eas-cli build -p ios --profile preview      # signs in to the Apple Developer account, makes certs
npx eas-cli build -p ios --profile production
npx eas-cli submit -p ios --profile production  # uploads to App Store Connect / TestFlight
```

### Automatic releases (EAS Workflows)

`.eas/workflows/iphone-release.yml` runs on EAS for every push to `main` that touches `apps/rev`,
`packages` or the lockfile, so nobody runs `eas build` or `eas update` by hand:

- `runtimeVersion` follows the project fingerprint (`policy: fingerprint`). It changes when
  anything native changes: the icon or splash, a config plugin, a native dependency, the SDK.
- If a `preview` build with the current fingerprint exists, the workflow publishes an OTA update
  to the `preview` channel. Installed builds load it on the next cold launch (open the app, close
  it from the app switcher, open it again).
- If no build has that fingerprint, it starts a new `preview` build instead. Install it from the
  build page on expo.dev (or the EAS email); its JS is already current.

Run it by hand with `npx eas-cli workflow:run iphone-release.yml` from `apps/rev`. One-time setup
on expo.dev: project > Settings > GitHub, connect `mfan88/rev` and set the base directory to
`apps/rev`. Manual `npx eas-cli update --channel preview` still works.

The bundle id is `me.zuxi.rev`. Before the first App Store upload, decide on the export compliance
answer (`ios.config.usesNonExemptEncryption` in app.json). The app only uses HTTPS.

## Layout

```
src/
  app/            routes only: each file renders one screen from src/screens
  screens/<name>/ the body of each screen and its private components
  components/     the shared kit ported from Figma (import from '@/components')
  theme/tokens.ts Fern & Amber tokens: colors (light + dark), space, radius, type ramp, shadows
  hooks/          useTheme()
  lib/            session + pairing, pack loading, request hook, fetch shims
```

## Desktop (Mac app)

On web at 1024 px or wider every paired route renders inside `components/desktop/AppShell`: the top
bar, the navigation sidebar on the left, and from 1280 px the assistant panel on the right. The top
bar's sidebar button (left) and sparkle button (right) collapse either side; both states are kept in
local storage (`desktop.sidebarOpen`, `desktop.assistantOpen`), so they survive a relaunch.
Dragging the assistant panel's left edge resizes it (300 to 640 px, and never so wide that the
main column drops under 480 px); the width is kept as `desktop.assistantWidth`. `useLayout()` returns `wide` and `full`, which are
always false on iPhone. A screen that wants a desktop version branches on `useLayout().wide` inside
its own folder. The Mac app is `apps/desktop` (see its README); in Tauri the session lives in the
macOS Keychain.

Rules:

- Colors come from `useTheme().colors` or a token name (`color="textMuted"`), never a hex.
  Text goes through `<Text variant=… color=…>`; icons through `<Icon name=…>` (Phosphor, one
  import each in `components/icon.tsx`).
- Pack HTML (prompts, explanations, Learn sections; prerendered KaTeX and Shiki) goes through
  `<Html html=…>`, a DOM component: a webview on iOS, plain DOM on web. Use one per block of
  content, not one per paragraph.
- Data: `useClient()` gives the typed `@review/api` client for the paired server; `lib/packs.ts`
  loads pack files; `useRequest()` wraps one async call. Grade math comes only from
  `@review/grades`.
- No upload or add-content flow on iPhone or Mac: course material comes from D2L, which the server pulls on its own.

## Routes

| Route | File | Screen (Figma frame) |
| --- | --- | --- |
| `/pair` | `app/pair.tsx` | `screens/pair` (no frame) |
| `/` | `app/index.tsx` | `screens/home` (01 · Home, 9:2) |
| `/search` | `app/search.tsx` | `screens/search` (search across every course, from Home) |
| `/course/[code]?section=` | `app/course/[code]/index.tsx` | `screens/learn` (02 · Learn, 10:98) |
| `/course/[code]/practice?deck=&item=` | `app/course/[code]/practice.tsx` | `screens/practice` (03 · Practice question, 11:147); no params is the Practice hub, `deck=unit:<section>` is one unit's questions |
| `/course/[code]/cards?unit=` | `app/course/[code]/cards.tsx` | `screens/practice/cards` (flashcards: 20 due per sitting; with `unit`, every card in that unit, self-paced) |
| `/course/[code]/long-answers` | `app/course/[code]/long-answers.tsx` | `screens/long-answers` (05 · Long answers, 12:354) |
| `/tutor?course=&section=&item=&q=` | `app/tutor.tsx` (form sheet) | `screens/tutor` (04 · AI tutor, 12:212) |
| `/grades` | `app/grades/index.tsx` | `screens/grades` (06 · At a glance, 14:319) |
| `/grades/[id]` | `app/grades/[id].tsx` | `screens/course-grade` (07 · Course detail, 15:409) |
| `/welcome` | `app/welcome.tsx` | `screens/landing` (wide web only, once per launch; see below) |

Every route but `/pair` sits behind `Stack.Protected` in `app/_layout.tsx` and needs a paired
device. The session (server URL, device key, optional Cloudflare Access service token) is one
JSON value in expo-secure-store (Keychain) on iOS and in localStorage on web.

The landing (Mac only) is a console that boots, then opens into a quick menu. It is dark in both
system modes. `menu.ts` works out everything it says from the offline copy: the headline, the
"Due soonest" action (the closest exam or assignment, else the course with the most cards due), up
to five courses, and what is coming up. Final dates are the ones saved on grade courses (over the
`FINALS` defaults) and midterm dates are built in (`MIDTERMS`, both in `screens/home/courses.ts`);
assignments come from D2L through the server's `GET /due` and are kept on the device (`landing.assignments`). A
server without that route just means no assignments are listed.
`timeline.ts` is the boot log, `glyphs.ts` the pixel lettering that `headline.tsx` draws. Any key
or a click skips the boot; then number keys, arrows and Return run the menu and Esc opens Home.
With Reduce Motion on it opens on the finished page. `index.tsx` is an empty stand-in for iPhone.

When an exam or mock is submitted, Claude regrades the short answers the pattern checker marked
wrong and can give partial marks; the saved score updates. A button on the results screen does the
same for an older attempt, or retries answers that failed.

## Parallel work: who owns what

Phase D is built by three streams at once. Each owns its folders and edits nothing else.

| Stream | Owns | Routes it may add |
| --- | --- | --- |
| A · Home, Learn, Long answers | `screens/home`, `screens/learn`, `screens/long-answers`, `app/index.tsx`, `app/course/[code]/index.tsx`, `app/course/[code]/long-answers.tsx` | `app/course/[code]/search.tsx` |
| B · Practice and AI tutor | `screens/practice`, `screens/tutor`, `app/course/[code]/practice.tsx`, `app/tutor.tsx`, new `lib/progress.ts` and `lib/rounds.ts` | `app/course/[code]/exam/…`, `app/course/[code]/cards.tsx` |
| C · Grades | `screens/grades`, `screens/course-grade`, `app/grades/*`, new `lib/grades-store.ts` | `app/grades/import.tsx` |

Shared, frozen during the streams (change only through the lead thread):
`components/*`, `components/desktop/*`, `theme/*`, `hooks/*`, `hooks/use-layout.ts`, `lib/session*.ts(x)`, `lib/packs.ts`, `lib/use-request.ts`,
`lib/fetch*.ts`, `lib/storage.ts` (local preferences, keys prefixed by feature), `lib/secure-storage*.ts`, `app/_layout.tsx`, `app/course/[code]/_layout.tsx`,
`screens/learn/course-mode.tsx` (A and B both render it), `app.json`, `package.json`.

- A component only one stream needs goes in that stream's `screens/<name>/` folder. If two
  streams need it, the second one asks the lead to promote it into `components/`.
- A new dependency changes `package.json` and `pnpm-lock.yaml`, which every stream shares. Add
  it in its own small commit; on a lockfile conflict, take `main`'s lockfile and rerun
  `pnpm install`.
