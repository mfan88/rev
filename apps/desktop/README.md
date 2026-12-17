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

Release builds check for an update at launch and install it in the background; it takes effect on
the next launch. Debug builds never check. The `desktop-release` workflow (tag `rev-mac-v*`) builds
and signs the app with `tauri-action`, and publishes the DMG, the updater archive and `latest.json`
to the public repo `mfan88/rev-releases`. That repo exists only to hold release assets, because
`review-shell` is private. The updater reads
`https://github.com/mfan88/rev-releases/releases/latest/download/latest.json`.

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
- [ ] **Release repo.** Create `mfan88/rev-releases` as a public repo initialized with a README
      (tauri-action needs an existing commit to tag), then a fine-grained token with
      `contents: write` on that repo only, stored as `RELEASES_TOKEN`.
- [ ] **First release.** Set the version in `src-tauri/tauri.conf.json` (and `Cargo.toml`), commit,
      then push the tag: `git tag rev-mac-v0.1.0 && git push origin rev-mac-v0.1.0`.
