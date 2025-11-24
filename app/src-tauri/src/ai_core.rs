use serde::{Deserialize, Serialize};
use rusqlite::Connection;
use mongodb::{Client, options::ClientOptions, bson};
use std::sync::{Arc, Mutex};

// MongoDB Connection String
const MONGO_URI: &str = "mongodb://atlas-sql-6922c7dbd75c58163c9555d5-y1vcwi.g.query.mongodb.net/sample_mflix?ssl=true&authSource=admin";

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
    pub mongo_client: Option<Client>,
}

impl AiManager {
    pub async fn new(app_handle: &tauri::AppHandle) -> Self {
        use tauri::Manager;
        let app_dir = app_handle.path().app_data_dir().unwrap();
        let db_path = app_dir.join("monarch.db").to_str().unwrap().to_string();
        
        // Try connecting to MongoDB
        let mongo_client = match ClientOptions::parse(MONGO_URI).await {
            Ok(mut client_options) => {
                client_options.app_name = Some("Monarch-AI".to_string());
                client_options.credential = Some(mongodb::options::Credential::builder()
                    .username(Some("Monarch-AI".to_string()))
                    .password(Some("Dodash2008".to_string()))
                    .build());
                
                match Client::with_options(client_options) {
                    Ok(client) => {
                        println!("✅ Connected to MongoDB Cloud Brain");
                        Some(client)
                    },
                    Err(e) => {
                        println!("⚠️ Failed to create MongoDB client: {}", e);
                        None
                    }
                }
            },
            Err(e) => {
                println!("⚠️ Failed to parse MongoDB URI: {}", e);
                None
            }
        };

        Self { db_path, mongo_client }
    }

    pub async fn process_input(&self, input: String) -> AiResponse {
        let input_lower = input.to_lowercase();
        
        // 1. Check MongoDB (Cloud Brain) for learned commands
        if let Some(client) = &self.mongo_client {
            let db = client.database("monarch_db");
            let collection = db.collection::<bson::Document>("learned_commands");
            
            let filter = bson::doc! { "command": &input_lower };
            
            if let Ok(Some(doc)) = collection.find_one(filter, None).await {
                if let Ok(action_type) = doc.get_str("action_type") {
                    if let Ok(action_data) = doc.get_str("action_data") {
                        return AiResponse {
                            text: format!("Выполняю изученную команду: {}", input),
                            action: Some(AiAction {
                                type_: action_type.to_string(),
                                data: action_data.to_string(),
                            }),
                        };
                    }
                }
            }
        }

        // 2. Check Local SQLite (Local Cache)
        if let Ok(conn) = Connection::open(&self.db_path) {
            let mut stmt = conn.prepare("SELECT action_type, action_data FROM learned_commands WHERE trigger_phrase = ?1").unwrap();
            let mut rows = stmt.query([&input_lower]).unwrap();

            if let Some(row) = rows.next().unwrap() {
                let action_type: String = row.get(0).unwrap();
                let action_data: String = row.get(1).unwrap();
                
                return AiResponse {
                    text: format!("Выполняю (локально): {}", input),
                    action: Some(AiAction {
                        type_: action_type,
                        data: action_data,
                    }),
                };
            }
        }

        // 3. Default AI Persona Response (Monarch)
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
                text: "Я могу управлять системой, открывать приложения, искать информацию и, что важнее, я могу учиться. Скажите мне новую команду, и я запомню её.".to_string(),
                action: None,
            };
        }

        // 4. Unknown command -> Trigger Learning Mode
        AiResponse {
            text: format!("Команда '{}' не распознана. Мои протоколы требуют обучения. Какое действие я должен выполнить?", input),
            action: Some(AiAction {
                type_: "propose_learning".to_string(),
                data: input.to_string(),
            }),
        }
    }
}
