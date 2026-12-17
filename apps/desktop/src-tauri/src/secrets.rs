//! Device secrets in the macOS Keychain. Service `me.zuxi.rev`, account = key.

#[cfg(target_os = "macos")]
const SERVICE: &str = "me.zuxi.rev";

fn check_key(key: &str) -> Result<(), String> {
    if key.starts_with("rev.") {
        Ok(())
    } else {
        Err("secret keys must start with \"rev.\"".into())
    }
}

#[cfg(target_os = "macos")]
fn entry(key: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, key).map_err(|e| e.to_string())
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub fn secret_get(key: String) -> Result<Option<String>, String> {
    check_key(&key)?;
    match entry(&key)?.get_password() {
        Ok(v) => Ok(Some(v)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub fn secret_set(key: String, value: String) -> Result<(), String> {
    check_key(&key)?;
    entry(&key)?.set_password(&value).map_err(|e| e.to_string())
}

#[cfg(target_os = "macos")]
#[tauri::command]
pub fn secret_delete(key: String) -> Result<(), String> {
    check_key(&key)?;
    match entry(&key)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

#[cfg(not(target_os = "macos"))]
const UNSUPPORTED: &str = "keychain is only available on macOS";

#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn secret_get(key: String) -> Result<Option<String>, String> {
    check_key(&key)?;
    Err(UNSUPPORTED.into())
}

#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn secret_set(key: String, _value: String) -> Result<(), String> {
    check_key(&key)?;
    Err(UNSUPPORTED.into())
}

#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn secret_delete(key: String) -> Result<(), String> {
    check_key(&key)?;
    Err(UNSUPPORTED.into())
}

#[cfg(test)]
mod tests {
    use super::check_key;

    #[test]
    fn only_rev_keys_are_allowed() {
        assert!(check_key("rev.session").is_ok());
        assert!(check_key("session").is_err());
        assert!(check_key("").is_err());
    }
}
