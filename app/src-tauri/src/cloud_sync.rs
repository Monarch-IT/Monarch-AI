use mongodb::{Client, options::ClientOptions, bson::doc};
use serde::{Deserialize, Serialize};
use chrono::Utc;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LearnedCommand {
    pub trigger: String,
    pub command: String,
    pub target: String,
    pub success_count: i32,
    pub last_used: String,
}

pub struct CloudSync {
    client: Option<Client>,
    db_name: String,
}

impl CloudSync {
    pub async fn new() -> Self {
        // MongoDB Atlas connection string (будет настроен позже)
        let connection_string = std::env::var("MONGODB_URI")
            .unwrap_or_else(|_| "mongodb://localhost:27017".to_string());
        
        let client = match ClientOptions::parse(&connection_string).await {
            Ok(options) => {
                match Client::with_options(options) {
                    Ok(client) => Some(client),
                    Err(e) => {
                        println!("Failed to create MongoDB client: {}", e);
                        None
                    }
                }
            }
            Err(e) => {
                println!("Failed to parse MongoDB URI: {}", e);
                None
            }
        };

        Self {
            client,
            db_name: "monarch_ai".to_string(),
        }
    }

    pub async fn save_command(&self, command: LearnedCommand) -> Result<(), String> {
        if let Some(client) = &self.client {
            let db = client.database(&self.db_name);
            let collection = db.collection::<LearnedCommand>("learned_commands");

            // Проверяем, существует ли команда
            let filter = doc! {
                "trigger": &command.trigger,
            };

            if let Ok(Some(_)) = collection.find_one(filter.clone(), None).await {
                // Обновляем существующую
                let update = doc! {
                    "$set": {
                        "command": &command.command,
                        "target": &command.target,
                        "last_used": &command.last_used,
                    },
                    "$inc": {
                        "success_count": 1
                    }
                };
                collection.update_one(filter, update, None).await
                    .map_err(|e| e.to_string())?;
            } else {
                // Создаем новую
                collection.insert_one(command, None).await
                    .map_err(|e| e.to_string())?;
            }
            Ok(())
        } else {
            Err("MongoDB client not initialized".to_string())
        }
    }

    pub async fn load_commands(&self) -> Result<Vec<LearnedCommand>, String> {
        if let Some(client) = &self.client {
            let db = client.database(&self.db_name);
            let collection = db.collection::<LearnedCommand>("learned_commands");

            let mut cursor = collection.find(None, None).await
                .map_err(|e| e.to_string())?;

            let mut commands = Vec::new();
            use futures::stream::StreamExt;
            
            while let Some(result) = cursor.next().await {
                match result {
                    Ok(command) => commands.push(command),
                    Err(e) => println!("Error reading command: {}", e),
                }
            }

            Ok(commands)
        } else {
            Err("MongoDB client not initialized".to_string())
        }
    }

    #[allow(dead_code)]
    pub async fn find_command(&self, trigger: &str) -> Option<LearnedCommand> {
        if let Some(client) = &self.client {
            let db = client.database(&self.db_name);
            let collection = db.collection::<LearnedCommand>("learned_commands");

            let filter = doc! {
                "trigger": trigger,
            };

            collection.find_one(filter, None).await.ok().flatten()
        } else {
            None
        }
    }
}
