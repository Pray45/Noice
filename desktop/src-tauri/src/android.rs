#[cfg(target_os = "android")]
mod bridge {
    use std::sync::OnceLock;

    use serde::Deserialize;
    use serde::de::DeserializeOwned;
    use serde_json::{Value, json};
    use tauri::plugin::PluginHandle;
    use tauri::{AppHandle, Manager, Wry};
    use tauri_plugin_noice_player::AndroidBridges;

    use crate::tree_library::TreeItem;

    static APP: OnceLock<AppHandle<Wry>> = OnceLock::new();
    const NOT_READY: &str = "Android services are not ready yet.";

    #[derive(Clone, Copy)]
    pub enum Bridge {
        Secure,
        Media,
        Auth,
        Permission,
        Audio,
        Sync,
        Update,
    }

    #[derive(Deserialize)]
    struct PickedTree {
        uri: Option<String>,
    }

    #[derive(Deserialize)]
    struct TreeReply {
        items: Vec<TreeItem>,
    }

    #[derive(Deserialize)]
    struct SecretValue {
        value: Option<String>,
    }

    #[derive(Deserialize)]
    struct SidecarText {
        text: Option<String>,
    }

    #[derive(Deserialize)]
    struct ImageBytes {
        base64: String,
    }

    #[derive(Deserialize)]
    struct PublishedUri {
        uri: String,
    }

    #[derive(Deserialize)]
    struct RedirectUrl {
        url: String,
    }

    pub fn init(app: &AppHandle<Wry>) {
        let _ = APP.set(app.clone());
    }

    pub fn app() -> Option<&'static AppHandle<Wry>> {
        APP.get()
    }

    pub fn schedule_retry() -> Result<(), String> {
        call::<Value>(Bridge::Sync, "schedule", json!({})).map(drop)
    }

    fn plugins() -> Result<tauri::State<'static, AndroidBridges<Wry>>, String> {
        let app = APP.get().ok_or_else(|| NOT_READY.to_owned())?;
        Ok(app.state::<AndroidBridges<Wry>>())
    }

    fn pick<'a>(plugins: &'a AndroidBridges<Wry>, bridge: Bridge) -> Result<&'a PluginHandle<Wry>, String> {
        let slot = match bridge {
            Bridge::Secure => &plugins.secure,
            Bridge::Media => &plugins.media,
            Bridge::Auth => &plugins.auth,
            Bridge::Permission => &plugins.permission,
            Bridge::Audio => &plugins.audio,
            Bridge::Sync => &plugins.sync,
            Bridge::Update => &plugins.update,
        };
        slot.get().ok_or_else(|| NOT_READY.to_owned())
    }

    pub fn call<T: DeserializeOwned>(bridge: Bridge, command: &str, payload: Value) -> Result<T, String> {
        let plugins = plugins()?;
        pick(&plugins, bridge)?
            .run_mobile_plugin(command, payload)
            .map_err(|error| error.to_string())
    }

    pub async fn call_async<T: DeserializeOwned>(
        bridge: Bridge,
        command: &str,
        payload: Value,
    ) -> Result<T, String> {
        let plugins = plugins()?;
        pick(&plugins, bridge)?
            .run_mobile_plugin_async(command, payload)
            .await
            .map_err(|error| error.to_string())
    }

    pub async fn update(command: &str, payload: Value) -> Result<Value, String> {
        call_async(Bridge::Update, command, payload).await
    }

    pub async fn pick_tree() -> Result<Option<String>, String> {
        let reply: PickedTree = call_async(Bridge::Audio, "pick_tree", json!({})).await?;
        Ok(reply.uri)
    }

    pub fn scan_tree(uri: &str) -> Result<Vec<TreeItem>, String> {
        let reply: TreeReply = call(Bridge::Audio, "scan_tree", json!({ "uri": uri }))?;
        Ok(reply.items)
    }

    pub fn read_sidecar_lrc(uri: &str) -> Option<String> {
        call::<SidecarText>(Bridge::Audio, "read_sidecar_lrc", json!({ "uri": uri }))
            .ok()?
            .text
    }

    pub fn read_content_bytes(uri: &str) -> Result<Vec<u8>, String> {
        use base64::Engine as _;
        let reply: ImageBytes = call(Bridge::Audio, "read_image", json!({ "uri": uri }))?;
        base64::engine::general_purpose::STANDARD
            .decode(reply.base64)
            .map_err(|error| error.to_string())
    }

    pub fn media_delete(uri: &str) -> Result<(), String> {
        call::<Value>(Bridge::Media, "media_store_delete", json!({ "uri": uri })).map(drop)
    }

    pub fn secret_read(key: &str) -> Result<Option<String>, String> {
        let reply: SecretValue = call(Bridge::Secure, "secure_get", json!({ "key": key }))?;
        Ok(reply.value)
    }

    pub fn secret_write(key: &str, value: &str) -> Result<(), String> {
        call::<Value>(Bridge::Secure, "secure_set", json!({ "key": key, "value": value })).map(drop)
    }

    pub fn secret_clear(key: &str) -> Result<(), String> {
        call::<Value>(Bridge::Secure, "secure_clear", json!({ "key": key })).map(drop)
    }

    pub async fn publish_download(path: &str, display_name: &str) -> Result<String, String> {
        let reply: PublishedUri = call_async(
            Bridge::Media,
            "media_store_publish",
            json!({ "path": path, "displayName": display_name }),
        )
        .await?;
        Ok(reply.uri)
    }

    pub fn open_sign_in(url: &str) -> Result<(), String> {
        call::<Value>(Bridge::Auth, "auth_open", json!({ "url": url })).map(drop)
    }

    pub async fn await_sign_in_redirect() -> Result<String, String> {
        let reply: RedirectUrl = call_async(Bridge::Auth, "auth_await", json!({})).await?;
        Ok(reply.url)
    }
}

#[cfg(not(target_os = "android"))]
#[allow(dead_code)]
mod bridge {
    const NOT_ANDROID: &str = "Android services are only available on Android.";

    pub fn init(_app: &tauri::AppHandle<tauri::Wry>) {}

    pub async fn pick_tree() -> Result<Option<String>, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn scan_tree(_uri: &str) -> Result<Vec<crate::tree_library::TreeItem>, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn read_sidecar_lrc(_uri: &str) -> Option<String> {
        None
    }

    pub fn read_content_bytes(_uri: &str) -> Result<Vec<u8>, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn media_delete(_uri: &str) -> Result<(), String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn secret_read(_key: &str) -> Result<Option<String>, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn secret_write(_key: &str, _value: &str) -> Result<(), String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn secret_clear(_key: &str) -> Result<(), String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub async fn publish_download(_path: &str, _display_name: &str) -> Result<String, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub fn open_sign_in(_url: &str) -> Result<(), String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub async fn await_sign_in_redirect() -> Result<String, String> {
        Err(NOT_ANDROID.to_owned())
    }

    pub async fn update(_command: &str, _payload: serde_json::Value) -> Result<serde_json::Value, String> {
        Err(NOT_ANDROID.to_owned())
    }
}

pub use bridge::*;

#[tauri::command]
pub async fn update_check(current: String) -> Result<serde_json::Value, String> {
    bridge::update("update_check", serde_json::json!({ "current": current })).await
}

#[tauri::command]
pub async fn update_download(
    apk_name: String,
    apk_url: String,
    sums_url: String,
) -> Result<serde_json::Value, String> {
    bridge::update(
        "update_download",
        serde_json::json!({ "apkName": apk_name, "apkUrl": apk_url, "sumsUrl": sums_url }),
    )
    .await
}

#[tauri::command]
pub async fn update_install(path: String) -> Result<serde_json::Value, String> {
    bridge::update("update_install", serde_json::json!({ "path": path })).await
}

#[tauri::command]
pub async fn update_open_install_settings() -> Result<serde_json::Value, String> {
    bridge::update("update_open_install_settings", serde_json::json!({})).await
}

#[derive(serde::Deserialize)]
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
struct NotificationReply {
    state: String,
}

#[cfg(target_os = "android")]
pub fn notification_state() -> Result<String, String> {
    bridge::call::<NotificationReply>(bridge::Bridge::Permission, "notification_state", serde_json::json!({}))
        .map(|reply| reply.state)
}

#[cfg(target_os = "android")]
pub async fn notification_request() -> Result<String, String> {
    bridge::call_async::<NotificationReply>(bridge::Bridge::Permission, "notification_request", serde_json::json!({}))
        .await
        .map(|reply| reply.state)
}

#[cfg(target_os = "android")]
pub fn notification_settings() -> Result<(), String> {
    bridge::call::<serde_json::Value>(bridge::Bridge::Permission, "notification_settings", serde_json::json!({}))
        .map(drop)
}

#[cfg(not(target_os = "android"))]
pub fn notification_state() -> Result<String, String> {
    Ok("granted".to_owned())
}

#[cfg(not(target_os = "android"))]
pub async fn notification_request() -> Result<String, String> {
    Ok("granted".to_owned())
}

#[cfg(not(target_os = "android"))]
pub fn notification_settings() -> Result<(), String> {
    Ok(())
}

#[cfg(all(test, not(target_os = "android")))]
mod tests {
    #[test]
    fn sidecar_lrc_is_never_read_off_android() {
        assert_eq!(super::read_sidecar_lrc("content://x/document/primary%3AMusic%2FSong.mp3"), None);
    }
}
