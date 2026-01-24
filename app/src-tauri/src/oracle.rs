use tauri::{command, AppHandle, Manager};
use serde_json::{json, Value};
use crate::AppState;
use crate::db_util::{KNOWLEDGE_TABLE};

#[command]
pub async fn save_knowledge(category: String, content: String, source: Option<String>, app_handle: AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let db = state.db.db();
    
    let id = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64;
    let entry = json!({
        "id": id,
        "category": category,
        "content": content,
        "source": source.unwrap_or_default(),
        "created_at": chrono::Utc::now().to_rfc3339()
    });
    let json_str = entry.to_string();

    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(KNOWLEDGE_TABLE).map_err(|e| e.to_string())?;
        table.insert(id, json_str.as_str()).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    
    Ok(())
}

#[command]
pub async fn atlas_query_knowledge_final(query: String, app_handle: AppHandle) -> Result<Vec<Value>, String> {
    internal_query_knowledge(&query, &app_handle).await
}

pub async fn internal_query_knowledge(query: &str, app_handle: &AppHandle) -> Result<Vec<Value>, String> {
    let state = app_handle.state::<AppState>();
    let db = state.db.db();
    
    let read_txn = db.begin_read().map_err(|e| e.to_string())?;
    let table = read_txn.open_table(KNOWLEDGE_TABLE).map_err(|e| e.to_string())?;
    
    let mut results = Vec::new();
    let query_lower = query.to_lowercase();
    let query_words: Vec<&str> = query_lower.split_whitespace().map(|w| w.trim_matches(|c: char| !c.is_alphanumeric())).collect();
    
    let range = table.range::<u64>(..).map_err(|e| e.to_string())?;
    for item in range {
        if let Ok((_id, json_val)) = item {
            if let Ok(val) = serde_json::from_str::<Value>(json_val.value()) {
                let content = val.get("content").and_then(|v| v.as_str()).unwrap_or_default().to_lowercase();
                let category = val.get("category").and_then(|v| v.as_str()).unwrap_or_default().to_lowercase();
                
                // Flexible Match:
                // 1. Straight contains
                let mut matched = content.contains(&query_lower) || category.contains(&query_lower);
                
                // 2. Query contains category or parts of it
                if !matched {
                    if query_lower.contains(&category) || query_lower.contains(&content) {
                        matched = true;
                    }
                }

                // 3. Keyword overlap (for Russian grammar endings)
                if !matched {
                    for word in &query_words {
                        if word.len() > 3 {
                            if content.contains(word) || category.contains(word) {
                                matched = true;
                                break;
                            }
                        }
                    }
                }
                
                if matched {
                    results.push(val);
                }
            }
        }
    }
    
    Ok(results)
}

#[command]
pub async fn delete_knowledge(id: i64, app_handle: AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let db = state.db.db();
    
    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(KNOWLEDGE_TABLE).map_err(|e| e.to_string())?;
        table.remove(id as u64).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[command]
pub async fn update_knowledge(id: i64, category: String, content: String, source: Option<String>, app_handle: AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let db = state.db.db();
    
    let entry = json!({
        "id": id,
        "category": category,
        "content": content,
        "source": source.unwrap_or_default(),
        "created_at": chrono::Utc::now().to_rfc3339()
    });
    let json_str = entry.to_string();

    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(KNOWLEDGE_TABLE).map_err(|e| e.to_string())?;
        table.insert(id as u64, json_str.as_str()).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    
    Ok(())
}
