use std::collections::HashSet;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, Mutex, MutexGuard, PoisonError};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::Serialize;
use serde_json::Value;
use tokio::io::AsyncWriteExt;

pub const MAX_STORE_BYTES: usize = 16 * 1024 * 1024;
pub const DEFAULT_OWNER: &str = "guest";
const DEFAULT_NAME: &str = "store";
const FALLBACK_FILE_NAME: &str = "store.json";
const SUFFIX_LEN: usize = 6;
const RENAME_BACKOFF_MS: [u64; 4] = [40, 80, 120, 160];
const READ_BACKOFF_MS: [u64; 3] = [50, 100, 200];
const KEPT_CORRUPT_COPIES: usize = 3;
const DIGITS: &[u8; 36] = b"0123456789abcdefghijklmnopqrstuvwxyz";
static UNREADABLE: LazyLock<Mutex<HashSet<PathBuf>>> = LazyLock::new(Mutex::default);

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CorruptCopy {
    pub name: String,
    pub at_ms: u128,
}

pub fn list_corrupt(root: &Path, owner: &str) -> Vec<CorruptCopy> {
    let dir = root.join("data").join(sanitize(owner, DEFAULT_OWNER));
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut copies: Vec<CorruptCopy> = entries
        .filter_map(|entry| entry.ok())
        .filter_map(|entry| {
            let file_name = entry.file_name().into_string().ok()?;
            let (name, millis) = file_name.split_once(".json.corrupt-")?;
            let at_ms = millis.parse::<u128>().ok()?;
            Some(CorruptCopy {
                name: name.to_string(),
                at_ms,
            })
        })
        .collect();
    copies.sort_by(|a, b| b.at_ms.cmp(&a.at_ms).then_with(|| a.name.cmp(&b.name)));
    copies
}

pub fn store_path(root: &Path, owner: &str, name: &str) -> PathBuf {
    root.join("data")
        .join(sanitize(owner, DEFAULT_OWNER))
        .join(format!("{}.json", sanitize(name, DEFAULT_NAME)))
}

fn sanitize(value: &str, fallback: &str) -> String {
    if value.is_empty() {
        return fallback.to_string();
    }
    let mut cleaned = String::with_capacity(value.len());
    for c in value.chars() {
        if c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_' || c == '-' {
            cleaned.push(c);
        } else {
            for byte in c.encode_utf8(&mut [0; 4]).bytes() {
                cleaned.push_str(&format!("~{byte:02x}"));
            }
        }
    }
    cleaned
}

pub async fn read(root: &Path, owner: &str, name: &str) -> Option<Value> {
    let path = store_path(root, owner, name);
    let bytes = match read_bytes(&path).await {
        Ok(bytes) => bytes,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return None,
        Err(error) => {
            tracing::warn!(%error, path = %path.display(), "could not read store");
            mark_unreadable(&path);
            return None;
        }
    };
    unmark_unreadable(&path);
    match serde_json::from_slice(&bytes) {
        Ok(value) => Some(value),
        Err(error) => {
            tracing::warn!(%error, path = %path.display(), "store is not valid JSON");
            move_aside(&path).await;
            None
        }
    }
}

async fn read_bytes(path: &Path) -> io::Result<Vec<u8>> {
    let mut result = tokio::fs::read(path).await;
    for delay in READ_BACKOFF_MS {
        if !matches!(&result, Err(error) if error.kind() != io::ErrorKind::NotFound) {
            break;
        }
        tokio::time::sleep(Duration::from_millis(delay)).await;
        result = tokio::fs::read(path).await;
    }
    result
}

fn unreadable() -> MutexGuard<'static, HashSet<PathBuf>> {
    UNREADABLE.lock().unwrap_or_else(PoisonError::into_inner)
}

fn mark_unreadable(path: &Path) {
    unreadable().insert(path.to_path_buf());
}

fn unmark_unreadable(path: &Path) -> bool {
    unreadable().remove(path)
}

async fn keep_unread_copy(path: &Path) {
    if !unmark_unreadable(path) {
        return;
    }
    let name = file_name_of(path);
    let target = path.with_file_name(format!("{name}.unread-{}", now_millis()));
    if let Err(error) = tokio::fs::copy(path, &target).await {
        tracing::warn!(%error, path = %path.display(), "could not copy unreadable store");
    }
}

async fn move_aside(path: &Path) {
    let name = file_name_of(path);
    let millis = now_millis();
    let target = path.with_file_name(format!("{name}.corrupt-{millis}"));
    if let Err(error) = tokio::fs::rename(path, &target).await {
        tracing::warn!(%error, path = %path.display(), "could not move corrupt store aside");
        return;
    }
    prune_corrupt_copies(path, name).await;
}

async fn prune_corrupt_copies(path: &Path, name: &str) {
    let Some(dir) = path.parent() else {
        return;
    };
    let prefix = format!("{name}.corrupt-");
    let mut entries = match tokio::fs::read_dir(dir).await {
        Ok(entries) => entries,
        Err(error) => {
            tracing::warn!(%error, path = %dir.display(), "could not list corrupt stores");
            return;
        }
    };
    let mut copies: Vec<(u128, PathBuf)> = Vec::new();
    loop {
        match entries.next_entry().await {
            Ok(Some(entry)) => {
                let file_name = entry.file_name();
                let millis = file_name
                    .to_str()
                    .and_then(|file_name| file_name.strip_prefix(prefix.as_str()))
                    .and_then(|millis| millis.parse::<u128>().ok());
                if let Some(millis) = millis {
                    copies.push((millis, entry.path()));
                }
            }
            Ok(None) => break,
            Err(error) => {
                tracing::warn!(%error, path = %dir.display(), "could not list corrupt stores");
                break;
            }
        }
    }
    copies.sort_by(|a, b| b.0.cmp(&a.0));
    for (_, stale) in copies.into_iter().skip(KEPT_CORRUPT_COPIES) {
        if let Err(error) = tokio::fs::remove_file(&stale).await {
            tracing::warn!(%error, path = %stale.display(), "could not remove old corrupt store");
        }
    }
}

pub async fn write(root: &Path, owner: &str, name: &str, data: &Value) -> Result<(), String> {
    let path = store_path(root, owner, name);
    if data.is_null() {
        return remove_if_exists(&path)
            .await
            .map_err(|error| error.to_string());
    }
    let bytes = serde_json::to_vec(data).map_err(|error| error.to_string())?;
    if bytes.len() > MAX_STORE_BYTES {
        return Err(format!(
            "Store is larger than {} MiB",
            MAX_STORE_BYTES / (1024 * 1024)
        ));
    }
    write_atomic(&path, &bytes)
        .await
        .map_err(|error| error.to_string())
}

async fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    keep_unread_copy(path).await;
    if let Some(parent) = path.parent() {
        if let Err(error) = tokio::fs::create_dir_all(parent).await {
            tracing::warn!(%error, path = %parent.display(), "could not create data folder");
        }
    }
    let tmp = temp_path(path);
    let result = async {
        write_synced(&tmp, bytes).await?;
        rename_with_retry(&tmp, path).await
    }
    .await;
    if let Err(error) = remove_if_exists(&tmp).await {
        tracing::warn!(%error, path = %tmp.display(), "could not remove temp file");
    }
    result
}

async fn remove_if_exists(path: &Path) -> io::Result<()> {
    match tokio::fs::remove_file(path).await {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(error),
    }
}

async fn write_synced(tmp: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut file = tokio::fs::File::create(tmp).await?;
    file.write_all(bytes).await?;
    file.sync_all().await
}

fn file_name_of(path: &Path) -> &str {
    path.file_name()
        .and_then(|name| name.to_str())
        .unwrap_or(FALLBACK_FILE_NAME)
}

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or(0)
}

fn temp_path(path: &Path) -> PathBuf {
    let name = file_name_of(path);
    let millis = now_millis();
    path.with_file_name(format!("{name}.{millis}.{}.tmp", base36()))
}

fn base36() -> String {
    let mut value = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.subsec_nanos() as u64)
        .unwrap_or(0);
    let mut suffix = String::with_capacity(SUFFIX_LEN);
    for _ in 0..SUFFIX_LEN {
        suffix.push(DIGITS[(value % 36) as usize] as char);
        value /= 36;
    }
    suffix
}

async fn rename_with_retry(tmp: &Path, target: &Path) -> io::Result<()> {
    let mut last = match tokio::fs::rename(tmp, target).await {
        Ok(()) => return Ok(()),
        Err(error) => error,
    };
    for delay in RENAME_BACKOFF_MS {
        tokio::time::sleep(Duration::from_millis(delay)).await;
        match tokio::fs::rename(tmp, target).await {
            Ok(()) => return Ok(()),
            Err(error) => last = error,
        }
    }
    tracing::warn!(%last, "rename failed");
    Err(last)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_root() -> tempfile::TempDir {
        tempfile::tempdir().expect("temp dir")
    }

    fn temp_files(dir: &Path) -> Vec<String> {
        std::fs::read_dir(dir)
            .expect("read dir")
            .filter_map(|entry| entry.ok())
            .map(|entry| entry.file_name().to_string_lossy().into_owned())
            .filter(|name| name.ends_with(".tmp"))
            .collect()
    }

    #[tokio::test]
    async fn written_value_reads_back() {
        let root = temp_root();
        let value = json!({ "state": { "volume": 0.4 }, "version": 1 });
        write(root.path(), "guest", "player", &value)
            .await
            .expect("write");
        let stored = read(root.path(), "guest", "player").await;
        assert_eq!(stored, Some(value));
    }

    #[tokio::test]
    async fn write_leaves_no_temp_file() {
        let root = temp_root();
        write(root.path(), "guest", "library", &json!({ "items": [] }))
            .await
            .expect("write");
        let dir = store_path(root.path(), "guest", "library")
            .parent()
            .expect("parent")
            .to_path_buf();
        assert!(temp_files(&dir).is_empty());
    }

    #[tokio::test]
    async fn missing_file_reads_as_none() {
        let root = temp_root();
        assert_eq!(read(root.path(), "guest", "settings").await, None);
    }

    #[tokio::test]
    async fn unparsable_file_reads_as_none() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "settings");
        std::fs::create_dir_all(path.parent().expect("parent")).expect("dirs");
        std::fs::write(&path, b"{").expect("write");
        assert_eq!(read(root.path(), "guest", "settings").await, None);
    }

    #[tokio::test]
    async fn owners_get_separate_files() {
        let root = temp_root();
        write(
            root.path(),
            "guest",
            "library",
            &json!({ "owner": "guest" }),
        )
        .await
        .expect("guest write");
        write(
            root.path(),
            "1234567890",
            "library",
            &json!({ "owner": "google" }),
        )
        .await
        .expect("google write");
        assert_eq!(
            read(root.path(), "guest", "library").await,
            Some(json!({ "owner": "guest" }))
        );
        assert_eq!(
            read(root.path(), "1234567890", "library").await,
            Some(json!({ "owner": "google" }))
        );
    }

    #[tokio::test]
    async fn store_name_is_sanitized() {
        let root = temp_root();
        write(
            root.path(),
            "../owner",
            "../library",
            &json!({ "ok": true }),
        )
        .await
        .expect("write");
        let path = store_path(root.path(), "../owner", "../library");
        assert_eq!(
            path.parent().expect("parent").file_name(),
            Some("~2e~2e~2fowner".as_ref())
        );
        assert_eq!(path.file_name(), Some("~2e~2e~2flibrary.json".as_ref()));
    }

    #[tokio::test]
    async fn oversized_write_is_rejected() {
        let root = temp_root();
        let value = json!("x".repeat(MAX_STORE_BYTES));
        assert_eq!(
            write(root.path(), "guest", "library", &value).await,
            Err("Store is larger than 16 MiB".to_string())
        );
    }

    fn store_dir(root: &Path, owner: &str, name: &str) -> PathBuf {
        store_path(root, owner, name)
            .parent()
            .expect("parent")
            .to_path_buf()
    }

    #[tokio::test]
    async fn second_write_replaces_first() {
        let root = temp_root();
        write(root.path(), "guest", "player", &json!({ "volume": 0.2 }))
            .await
            .expect("first write");
        write(root.path(), "guest", "player", &json!({ "volume": 0.9 }))
            .await
            .expect("second write");
        assert_eq!(
            read(root.path(), "guest", "player").await,
            Some(json!({ "volume": 0.9 }))
        );
        assert!(temp_files(&store_dir(root.path(), "guest", "player")).is_empty());
    }

    #[tokio::test]
    async fn repeated_writes_leave_only_the_store_file() {
        let root = temp_root();
        for index in 0..5 {
            write(root.path(), "guest", "library", &json!({ "index": index }))
                .await
                .expect("write");
        }
        let names: Vec<String> = std::fs::read_dir(store_dir(root.path(), "guest", "library"))
            .expect("read dir")
            .map(|entry| {
                entry
                    .expect("entry")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .collect();
        assert_eq!(names, vec!["library.json".to_string()]);
    }

    #[tokio::test]
    async fn truncated_json_reads_as_none_without_panicking() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "player");
        std::fs::create_dir_all(path.parent().expect("parent")).expect("dirs");
        std::fs::write(&path, br#"{"state":{"volume":0.4"#).expect("write");
        assert_eq!(read(root.path(), "guest", "player").await, None);
    }

    #[tokio::test]
    async fn corrupt_file_is_moved_aside_before_reading_as_none() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "player");
        let dir = path.parent().expect("parent").to_path_buf();
        std::fs::create_dir_all(&dir).expect("dirs");
        std::fs::write(&path, b"not json").expect("write");
        assert_eq!(read(root.path(), "guest", "player").await, None);

        assert!(!path.exists());
        let moved: Vec<PathBuf> = std::fs::read_dir(&dir)
            .expect("read dir")
            .map(|entry| entry.expect("entry").path())
            .filter(|moved| {
                moved
                    .file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with("player.json.corrupt-"))
            })
            .collect();
        assert_eq!(moved.len(), 1);
        assert_eq!(std::fs::read(&moved[0]).expect("read moved"), b"not json");
    }

    #[tokio::test]
    async fn write_after_corrupt_file_recovers_the_store() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "player");
        std::fs::create_dir_all(path.parent().expect("parent")).expect("dirs");
        std::fs::write(&path, b"not json").expect("write");
        assert_eq!(read(root.path(), "guest", "player").await, None);

        let value = json!({ "volume": 0.7 });
        write(root.path(), "guest", "player", &value)
            .await
            .expect("write");
        assert_eq!(read(root.path(), "guest", "player").await, Some(value));
    }

    #[test]
    fn guest_and_account_owners_get_their_own_folder() {
        let root = Path::new("root");
        assert_eq!(
            store_path(root, "guest", "library"),
            root.join("data").join("guest").join("library.json")
        );
        assert_eq!(
            store_path(root, "1234567890", "library"),
            root.join("data").join("1234567890").join("library.json")
        );
    }

    #[test]
    fn empty_owner_falls_back_to_guest_folder() {
        let root = Path::new("root");
        let guest = root.join("data").join("guest").join("library.json");
        assert_eq!(store_path(root, "", "library"), guest);
    }

    #[test]
    fn empty_name_falls_back_to_store() {
        let root = Path::new("root");
        assert_eq!(
            store_path(root, "guest", ""),
            root.join("data").join("guest").join("store.json")
        );
    }

    #[test]
    fn names_with_different_punctuation_do_not_collide() {
        let root = Path::new("root");
        assert_ne!(
            store_path(root, "guest", "a.b"),
            store_path(root, "guest", "ab")
        );
        assert_eq!(
            store_path(root, "guest", "a.b"),
            root.join("data").join("guest").join("a~2eb.json")
        );
    }

    #[test]
    fn plain_names_are_unchanged() {
        let root = Path::new("root");
        assert_eq!(
            store_path(root, "guest", "my_store-1"),
            root.join("data").join("guest").join("my_store-1.json")
        );
    }

    #[tokio::test]
    async fn punctuated_name_round_trips_to_its_own_value() {
        let root = temp_root();
        write(root.path(), "guest", "a.b", &json!({ "dot": true }))
            .await
            .expect("write");
        assert_eq!(
            read(root.path(), "guest", "a.b").await,
            Some(json!({ "dot": true }))
        );
        assert_eq!(read(root.path(), "guest", "ab").await, None);
    }

    #[tokio::test]
    async fn writing_null_removes_the_store() {
        let root = temp_root();
        write(root.path(), "guest", "player", &json!({ "volume": 0.5 }))
            .await
            .expect("write");
        write(root.path(), "guest", "player", &Value::Null)
            .await
            .expect("null write");
        assert!(!store_path(root.path(), "guest", "player").exists());
        assert_eq!(read(root.path(), "guest", "player").await, None);
    }

    #[tokio::test]
    async fn writing_null_for_a_missing_store_is_ok() {
        let root = temp_root();
        assert_eq!(write(root.path(), "guest", "player", &Value::Null).await, Ok(()));
        assert_eq!(read(root.path(), "guest", "player").await, None);
    }

    #[test]
    fn traversal_stays_inside_the_data_folder() {
        let root = Path::new("root");
        let data = root.join("data");
        for (owner, name) in [
            ("..", ".."),
            ("../../evil", "../../secret"),
            ("a/b\\c", "d/e"),
            (".", "/absolute"),
        ] {
            let path = store_path(root, owner, name);
            assert!(path.starts_with(&data), "{path:?} escaped the data folder");
            assert_eq!(path.parent().and_then(Path::parent), Some(data.as_path()));
            assert_eq!(
                path.file_name()
                    .and_then(|name| name.to_str())
                    .map(|name| name.ends_with(".json")),
                Some(true)
            );
        }
    }

    #[tokio::test]
    async fn traversal_write_lands_in_the_data_folder() {
        let root = temp_root();
        write(root.path(), "../..", "../escape", &json!({ "ok": true }))
            .await
            .expect("write");
        let entries: Vec<String> = std::fs::read_dir(root.path())
            .expect("read dir")
            .map(|entry| {
                entry
                    .expect("entry")
                    .file_name()
                    .to_string_lossy()
                    .into_owned()
            })
            .collect();
        assert_eq!(entries, vec!["data".to_string()]);
        assert_eq!(
            read(root.path(), "../..", "../escape").await,
            Some(json!({ "ok": true }))
        );
    }

    #[test]
    fn uppercase_letters_are_encoded() {
        let root = Path::new("root");
        assert_eq!(
            store_path(root, "guest", "A"),
            root.join("data").join("guest").join("~41.json")
        );
        assert_ne!(
            store_path(root, "guest", "A"),
            store_path(root, "guest", "a")
        );
    }

    #[test]
    fn all_lowercase_names_are_unchanged() {
        let root = Path::new("root");
        assert_eq!(
            store_path(root, "guest", "library-2"),
            root.join("data").join("guest").join("library-2.json")
        );
    }

    #[tokio::test]
    async fn uppercase_name_round_trips_without_sharing_its_lowercase_file() {
        let root = temp_root();
        write(root.path(), "guest", "A", &json!({ "upper": true }))
            .await
            .expect("write");
        assert_eq!(
            read(root.path(), "guest", "A").await,
            Some(json!({ "upper": true }))
        );
        assert_eq!(read(root.path(), "guest", "a").await, None);
    }

    #[tokio::test]
    async fn corrupt_copies_keep_only_the_newest_three() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "player");
        let dir = path.parent().expect("parent").to_path_buf();
        std::fs::create_dir_all(&dir).expect("dirs");
        for old in [10u128, 20, 30, 40, 50] {
            std::fs::write(dir.join(format!("player.json.corrupt-{old}")), b"old").expect("old");
        }
        std::fs::write(dir.join("library.json.corrupt-1"), b"other").expect("other");
        std::fs::write(&path, b"not json").expect("write");

        assert_eq!(read(root.path(), "guest", "player").await, None);

        let mut kept: Vec<u128> = std::fs::read_dir(&dir)
            .expect("read dir")
            .filter_map(|entry| {
                let name = entry.expect("entry").file_name().to_string_lossy().into_owned();
                name.strip_prefix("player.json.corrupt-")
                    .and_then(|millis| millis.parse::<u128>().ok())
            })
            .collect();
        kept.sort_unstable();
        assert_eq!(kept.len(), 3);
        assert_eq!(kept[0], 40);
        assert_eq!(kept[1], 50);
        assert!(kept[2] > 50);
        assert!(dir.join("library.json.corrupt-1").exists());
        assert!(!path.exists());
    }

    #[tokio::test]
    async fn write_after_failed_read_keeps_an_unread_copy() {
        let root = temp_root();
        let path = store_path(root.path(), "guest", "player");
        let dir = path.parent().expect("parent").to_path_buf();
        std::fs::create_dir_all(&dir).expect("dirs");
        std::fs::write(&path, br#"{"volume":0.2}"#).expect("old");
        mark_unreadable(&path);

        write(root.path(), "guest", "player", &json!({ "volume": 0.9 }))
            .await
            .expect("write");

        let copies: Vec<PathBuf> = std::fs::read_dir(&dir)
            .expect("read dir")
            .map(|entry| entry.expect("entry").path())
            .filter(|copy| {
                copy.file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with("player.json.unread-"))
            })
            .collect();
        assert_eq!(copies.len(), 1);
        assert_eq!(std::fs::read(&copies[0]).expect("read copy"), br#"{"volume":0.2}"#);
        assert_eq!(
            read(root.path(), "guest", "player").await,
            Some(json!({ "volume": 0.9 }))
        );
    }

    #[test]
    fn corrupt_listing_returns_names_and_times_newest_first() {
        let root = temp_root();
        let dir = root.path().join("data").join("guest");
        std::fs::create_dir_all(&dir).expect("dirs");
        std::fs::write(dir.join("player.json.corrupt-100"), b"old").expect("old");
        std::fs::write(dir.join("library.json.corrupt-300"), b"new").expect("new");
        std::fs::write(dir.join("player.json"), b"{}").expect("live");
        std::fs::write(dir.join("player.json.unread-900"), b"copy").expect("unread");
        std::fs::write(dir.join("odd.json.corrupt-soon"), b"bad").expect("bad");
        std::fs::create_dir_all(root.path().join("data").join("1234567890")).expect("other");
        std::fs::write(
            root.path().join("data").join("1234567890").join("x.json.corrupt-5"),
            b"other",
        )
        .expect("other copy");

        assert_eq!(
            list_corrupt(root.path(), "guest"),
            vec![
                CorruptCopy { name: "library".into(), at_ms: 300 },
                CorruptCopy { name: "player".into(), at_ms: 100 },
            ]
        );
        assert_eq!(list_corrupt(root.path(), "missing").len(), 0);
    }

    #[tokio::test]
    async fn normal_write_keeps_no_unread_copy() {
        let root = temp_root();
        write(root.path(), "guest", "player", &json!({ "volume": 0.2 }))
            .await
            .expect("first write");
        write(root.path(), "guest", "player", &json!({ "volume": 0.9 }))
            .await
            .expect("second write");
        let copies = std::fs::read_dir(store_dir(root.path(), "guest", "player"))
            .expect("read dir")
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.file_name().to_string_lossy().contains(".unread-"))
            .count();
        assert_eq!(copies, 0);
    }
}
