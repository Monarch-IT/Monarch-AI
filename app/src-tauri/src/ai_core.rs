use serde::{Deserialize, Serialize};
use rusqlite::Connection;
use std::collections::HashMap;
use std::sync::Mutex;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AiResponse {
    pub text: String,
    pub action: Option<AiAction>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AiAction {
    pub type_: String,
    pub data: String,
}

pub struct AiManager {
    pub db_path: String,
    pub mongo_client: Option<mongodb::Client>,
    command_cache: Mutex<HashMap<String, (String, String)>>, // command -> (action_type, action_data)
}

impl AiManager {
    pub async fn new(app_handle: &tauri::AppHandle) -> Self {
        use tauri::Manager;
        let app_dir = app_handle.path().app_data_dir().unwrap();
        let db_path = app_dir.join("monarch.db").to_str().unwrap().to_string();
        
        // Try to connect to MongoDB (Cloud)
        let mongo_client = match mongodb::Client::with_uri_str("mongodb+srv://monarch:monarch@cluster0.mongodb.net/?retryWrites=true&w=majority").await {
            Ok(client) => {
                println!("✅ Connected to MongoDB Cloud");
                Some(client)
            },
            Err(e) => {
                println!("⚠️ Offline Mode: MongoDB not available ({})", e);
                None
            }
        };

        let mut manager = Self { 
            db_path, 
            mongo_client,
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

    pub async fn process_input(&self, input: String) -> AiResponse {
        let input_lower = input.to_lowercase().trim().to_string();
        
        // 1. FAST: Check in-memory cache first (0.001ms)
        {
            let cache = self.command_cache.lock().unwrap();
            if let Some((action_type, action_data)) = cache.get(&input_lower) {
                return AiResponse {
                    text: format!("Выполняю: {}", input),
                    action: Some(AiAction {
                        type_: action_type.clone(),
                        data: action_data.clone(),
                    }),
                };
            }
        }
        
        // 2. Quick responses (no DB needed)
        if input_lower.contains("привет") || input_lower.contains("hello") {
            return AiResponse {
                text: "Системы Монарха онлайн. Я готов к вашим указаниям.".to_string(),
                action: None,
            };
        }

        if input_lower.contains("кто ты") || input_lower.contains("who are you") {
            return AiResponse {
                text: "Я Монарх. Вершина цифровой эволюции, созданная для управления вашим цифровым пространством. Я учусь и адаптируюсь.".to_string(),
                action: None,
            };
        }
        
        if input_lower.contains("что ты умеешь") || input_lower.contains("help") {
            return AiResponse {
                text: "Я могу управлять системой, открывать приложения и веб-сайты, искать информацию. Я учусь автоматически при первом выполнении команды.".to_string(),
                action: None,
            };
        }

        // 3. Smart detection: App or Website?
        if input_lower.starts_with("открой ") || input_lower.starts_with("запусти ") || input_lower.starts_with("open ") {
            let target = input_lower
                .trim_start_matches("открой ")
                .trim_start_matches("запусти ")
                .trim_start_matches("open ")
                .trim();
            
            // Check if it's a website (contains domain patterns)
            if target.contains(".com") || target.contains(".ru") || target.contains(".org") 
                || target.contains("ютуб") || target.contains("youtube") 
                || target.contains("гугл") || target.contains("google")
                || target.contains("вк") || target.contains("vk") {
                
                // It's a website
                let url = self.normalize_url(target);
                return AiResponse {
                    text: format!("Открываю сайт {}", url),
                    action: Some(AiAction {
                        type_: "open_url".to_string(),
                        data: url,
                    }),
                };
            } else {
                // It's an application
                return AiResponse {
                    text: format!("Открываю приложение {}", target),
                    action: Some(AiAction {
                        type_: "open_app".to_string(),
                        data: target.to_string(),
                    }),
                };
            }
        }

        // 4. Unknown command
        AiResponse {
            text: format!("Команда '{}' не распознана. Уточните: это приложение или веб-сайт?", input),
            action: Some(AiAction {
                type_: "propose_learning".to_string(),
                data: input.to_string(),
            }),
        }
    }
    
    fn normalize_url(&self, input: &str) -> String {
        // Map common names to URLs
        let url = match input {
            "ютуб" | "youtube" => "https://youtube.com",
            "гугл" | "google" => "https://google.com",
            "вк" | "vk" => "https://vk.com",
            "яндекс" | "yandex" => "https://yandex.ru",
            "github" => "https://github.com",
            _ => {
                // If already a URL, return as is
                if input.starts_with("http") {
                    return input.to_string();
                }
                // Otherwise, assume it's a domain
                if input.contains(".") {
                    return format!("https://{}", input);
                }
                // Default: search on Google
                return format!("https://google.com/search?q={}", input);
            }
        };
        url.to_string()
    }
    
    pub fn learn_command(&self, command: String, action_type: String, action_data: String) {
        let command_lower = command.to_lowercase().trim().to_string();
        
        // Add to cache immediately
        {
            let mut cache = self.command_cache.lock().unwrap();
            cache.insert(command_lower.clone(), (action_type.clone(), action_data.clone()));
        }
        
        // Save to SQLite
        if let Ok(conn) = Connection::open(&self.db_path) {
            let _ = conn.execute(
                "INSERT OR REPLACE INTO learned_commands (trigger_phrase, action_type, action_data) VALUES (?1, ?2, ?3)",
                [&command_lower, &action_type, &action_data],
            );
            println!("✅ Learned command: {} -> {} {}", command_lower, action_type, action_data);
        }
    }
}
