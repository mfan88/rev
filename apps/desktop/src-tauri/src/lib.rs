mod secrets;

use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};
use tauri_plugin_updater::UpdaterExt;

/// Checks for an update once, at launch. When one is found it is downloaded in the
/// background, then a prompt offers to install it and relaunch right away, or later.
async fn check_for_update(app: AppHandle) -> Result<(), Box<dyn std::error::Error>> {
    let Some(update) = app.updater()?.check().await? else {
        return Ok(());
    };
    let bytes = update.download(|_, _| {}, || {}).await?;

    let handle = app.clone();
    app.dialog()
        .message(format!(
            "rev {} is ready to install. You have {}.",
            update.version, update.current_version
        ))
        .title("Update available")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::OkCancelCustom(
            "Install and relaunch".to_string(),
            "Later".to_string(),
        ))
        .show(move |install| {
            if !install {
                return;
            }
            match update.install(&bytes) {
                Ok(()) => handle.restart(),
                Err(e) => {
                    eprintln!("rev: update install failed: {e}");
                    handle
                        .dialog()
                        .message(format!("The update could not be installed: {e}"))
                        .title("Update failed")
                        .kind(MessageDialogKind::Error)
                        .show(|_| {});
                }
            }
        });
    Ok(())
}

pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            secrets::secret_get,
            secrets::secret_set,
            secrets::secret_delete
        ])
        .setup(|app| {
            if !cfg!(debug_assertions) {
                let handle = app.handle().clone();
                tauri::async_runtime::spawn(async move {
                    if let Err(e) = check_for_update(handle).await {
                        eprintln!("rev: update check failed: {e}");
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!());
    if let Err(e) = result {
        eprintln!("rev: failed to run the app: {e}");
    }
}
