use crate::db_util::{MonarchDB, LEARNED_TABLE};
use std::collections::HashMap;
use std::sync::{Mutex, Arc};
use redb::{Database, ReadableTable};

pub struct AiManager {
    db: Arc<Database>,
    pub app_handle: tauri::AppHandle,
    command_cache: Mutex<HashMap<String, (String, String)>>,
}

impl AiManager {
    pub async fn new(app_handle: &tauri::AppHandle, monarch_db: Arc<MonarchDB>) -> Self {
        let mut manager = Self { 
            db: monarch_db.db(), 
            app_handle: app_handle.clone(),
            command_cache: Mutex::new(HashMap::new()),
        };
        
        manager.load_cache();
        manager
    }
    
    fn load_cache(&mut self) {
        let read_txn = match self.db.begin_read() {
            Ok(txn) => txn,
            Err(_) => return,
        };
        
        let table = match read_txn.open_table(LEARNED_TABLE) {
            Ok(t) => t,
            Err(_) => return,
        };

        let mut cache = self.command_cache.lock().unwrap();
        for item in table.iter().unwrap().filter_map(Result::ok) {
            let trigger = item.0.value().to_string();
            let json_str = item.1.value();
            if let Ok(val) = serde_json::from_str::<serde_json::Value>(json_str) {
                let action_type = val.get("type").and_then(|v| v.as_str()).unwrap_or_default().to_string();
                let action_data = val.get("data").and_then(|v| v.as_str()).unwrap_or_default().to_string();
                cache.insert(trigger, (action_type, action_data));
            }
        }
        println!("✅ Loaded {} commands into cache", cache.len());
    }
}
