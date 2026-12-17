fn main() {
    // Listing the app commands makes Tauri generate allow/deny permissions for them,
    // so capabilities/default.json can grant them to the main window only.
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&["secret_get", "secret_set", "secret_delete"]),
    ))
    .expect("failed to run tauri-build");
}
