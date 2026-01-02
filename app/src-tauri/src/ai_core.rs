use rusqlite::Connection;
use std::collections::HashMap;
use std::sync::Mutex;

pub struct AiManager {
    pub db_path: String,
    pub app_handle: tauri::AppHandle,
    command_cache: Mutex<HashMap<String, (String, String)>>, // command -> (action_type, action_data)
}

impl AiManager {
    pub async fn new(app_handle: &tauri::AppHandle) -> Self {
        use tauri::Manager;
        let app_dir = app_handle.path().app_data_dir().unwrap();
        let db_path = app_dir.join("monarch.db").to_str().unwrap().to_string();
        
        // MongoDB Removed for Offline Mode
        println!("✅ Offline Mode: Using local SQLite database only");

        let mut manager = Self { 
            db_path, 
            app_handle: app_handle.clone(),
            command_cache: Mutex::new(HashMap::new()),
        };
        
        // Load learned commands into cache for fast access
        manager.load_cache();
        
        manager
    }
    
    fn load_cache(&mut self) {
        if let Ok(conn) = Connection::open(&self.db_path) {
            if let Ok(mut stmt) = conn.prepare("SELECT trigger_phrase, action_type, action_data FROM learned_commands") {
                if let Ok(rows) = stmt.query_map([], |row| {
                    Ok((
                        row.get::<_, String>(0)?,
                        row.get::<_, String>(1)?,
                        row.get::<_, String>(2)?
                    ))
                }) {
                    let mut cache = self.command_cache.lock().unwrap();
                    for row in rows.flatten() {
                        cache.insert(row.0, (row.1, row.2));
                    }
                    println!("✅ Loaded {} commands into cache", cache.len());
                }
            }
        }
    }
}
