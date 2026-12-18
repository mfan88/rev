# rev for Mac (`@review/desktop`)

A Tauri 2 shell that bundles the rev Expo web export (`apps/rev/dist`) into a Mac app. Inside the
shell the device session is kept in the macOS Keychain, and release builds update themselves.

## Commands

Run these on a Mac (Rust and Xcode command line tools installed). The `build`, `check` and `test`
script names are left unused on purpose: the root runs `pnpm -r` over them on Linux CI.

```sh
pnpm --filter @review/desktop dev      # starts the rev web dev server on :8081 and opens the app
pnpm --filter @review/desktop bundle   # full release bundle (needs the signing keys below)

# Unsigned local .app, no updater artifacts:
pnpm --filter @review/desktop tauri build --bundles app --no-sign \
  --config '{"bundle":{"createUpdaterArtifacts":false}}'
```

The bundle lands in `src-tauri/target/release/bundle/`.

## Keychain storage

`apps/rev/src/lib/secure-storage.web.ts` calls the `secret_get`, `secret_set` and `secret_delete`
commands (`src-tauri/src/secrets.rs`) when it runs inside Tauri. Items are stored under the
Keychain service `me.zuxi.rev`, with the key as the account name. Only keys starting with `rev.`
are accepted, and only the `main` window may call the commands (`capabilities/default.json`). In a
plain browser the same module falls back to localStorage. A value that is only in localStorage is
copied into the Keychain on first read, then removed from localStorage.

## Updates

Release builds check for an update once, at launch, and never poll after that. When one is found it
downloads in the background, then a prompt offers **Install and relaunch** (installs it and restarts
rev right away) or **Later** (nothing is installed; the next launch asks again). Debug builds never check. The `desktop-release` workflow (tag `rev-mac-v*`) builds
and signs the app with `tauri-action`, and publishes the DMG, the updater archive and `latest.json`
as a release of this repo (`mfan88/rev`, public) with the built-in `GITHUB_TOKEN`. The updater reads
`https://github.com/mfan88/rev/releases/latest/download/latest.json`. Only Mac builds may be released here, since the updater
follows the repo's latest release.

## One-time setup on the Mac

- [ ] **Code signing.** Create a Developer ID Application certificate, export it as a `.p12`, and
      store these repository secrets: `APPLE_CERTIFICATE` (the `.p12`, base64-encoded),
      `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY` (e.g. `Developer ID Application: Name (TEAMID)`).
- [ ] **Notarization.** Create an app-specific password at appleid.apple.com and store `APPLE_ID`,
      `APPLE_PASSWORD` (the app-specific password) and `APPLE_TEAM_ID`.
- [ ] **Updater key.** Run `pnpm --filter @review/desktop tauri signer generate -w ~/.tauri/rev.key`.
      Put the public key in `src-tauri/tauri.conf.json` under `plugins.updater.pubkey`, and store the
      private key and its password as `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
      The release workflow refuses to run until the pubkey is set.
- [ ] **Releasing.** Bump the version in `src-tauri/tauri.conf.json`, `Cargo.toml` and
      `package.json`, and merge to `main`. The `desktop-tag` workflow sees a version with no
      `rev-mac-v<version>` tag, creates the tag and runs `desktop-release`. Versions already tagged
      are skipped. Pushing a `rev-mac-v*` tag by hand still works.
