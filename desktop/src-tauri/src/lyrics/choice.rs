use std::collections::HashMap;
use std::path::Path;

use serde_json::{Value, json};

use super::LyricsResult;
use crate::persist;

const OWNER: &str = "guest";
const STORE: &str = "lyrics-overrides";

pub async fn read_overrides(root: &Path) -> HashMap<String, LyricsResult> {
    persist::read(root, OWNER, STORE)
        .await
        .and_then(|value| serde_json::from_value(value.get("state").cloned().unwrap_or(Value::Null)).ok())
        .unwrap_or_default()
}

pub async fn write_overrides(root: &Path, overrides: &HashMap<String, LyricsResult>) -> Result<(), String> {
    let state = serde_json::to_value(overrides).map_err(|error| error.to_string())?;
    persist::write(root, OWNER, STORE, &json!({ "state": state, "version": 1 })).await
}

