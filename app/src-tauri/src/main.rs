#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai_core;
mod automation;
mod commands;

use tauri::Manager;
use std::process::Command;
use rusqlite::{Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use ai_core::{AiResponse, AiManager};
use commands::{open_url, execute_system_command};
use automation::Automation;
use tokio::sync::Mutex;
use mongodb::bson;

// Database models
#[derive(Debug, Serialize, Deserialize)]
struct ChatMessage {
    id: Option<i64>,
    role: String,
    content: String,
    timestamp: String,
}

#[derive(Debug, Serialize, Deserialize)]
struct UserSettings {
    id: Option<i64>,
    theme: String,
    voice_enabled: bool,
    ai_mode: String,
}

// Tauri App State
struct AppState {
    ai_manager: Mutex<AiManager>,
}

// Initialize database
fn init_database(app_handle: &tauri::AppHandle) -> SqlResult<Connection> {
    let app_dir = app_handle.path().app_data_dir().expect("Failed to get app data dir");
    std::fs::create_dir_all(&app_dir).expect("Failed to create app data directory");
    
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path)?;
    
    // Create tables
    conn.execute(
        "CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            timestamp TEXT NOT NULL
        )",
        [],
    )?;
    
    conn.execute(
        "CREATE TABLE IF NOT EXISTS user_settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            theme TEXT NOT NULL DEFAULT 'dark',
            voice_enabled INTEGER NOT NULL DEFAULT 1,
            ai_mode TEXT NOT NULL DEFAULT 'chat'
        )",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS learned_commands (
            id INTEGER PRIMARY KEY,
            trigger_phrase TEXT NOT NULL UNIQUE,
            action_type TEXT NOT NULL,
            action_data TEXT NOT NULL,
            created_at TEXT NOT NULL
        )",
        [],
    )?;
    
    // Insert default settings if not exists
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM user_settings",
        [],
        |row| row.get(0),
    )?;
    
    if count == 0 {
        conn.execute(
            "INSERT INTO user_settings (theme, voice_enabled, ai_mode) VALUES (?1, ?2, ?3)",
            ["dark", "1", "chat"],
        )?;
    }
    
    Ok(conn)
}

// Tauri commands
#[tauri::command]
fn system_speak(text: String) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let escaped_text = text.replace("'", "''");
        let ps_command = format!(
            "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).Speak('{}')",
            escaped_text
        );
        
        Command::new("powershell")
            .args(&["-Command", &ps_command])
            .output()
            .map_err(|e| e.to_string())?;
    }
    
    #[cfg(target_os = "macos")]
    {
        Command::new("say")
            .arg(&text)
            .output()
            .map_err(|e| e.to_string())?;
    }
    
    Ok("Success".to_string())
}

#[tauri::command]
fn system_notify(title: String, body: String) -> Result<String, String> {
    println!("Notification: {} - {}", title, body);
    Ok("Success".to_string())
}

#[tauri::command]
fn save_chat_message(app_handle: tauri::AppHandle, role: String, content: String) -> Result<String, String> {
    let conn = init_database(&app_handle).map_err(|e| e.to_string())?;
    let timestamp = chrono::Local::now().to_rfc3339();
    
    conn.execute(
        "INSERT INTO chat_history (role, content, timestamp) VALUES (?1, ?2, ?3)",
        [&role, &content, &timestamp],
    ).map_err(|e| e.to_string())?;
    
    Ok("Message saved".to_string())
}

#[tauri::command]
fn get_chat_history(app_handle: tauri::AppHandle, limit: i64) -> Result<Vec<ChatMessage>, String> {
    let conn = init_database(&app_handle).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare(
        "SELECT id, role, content, timestamp FROM chat_history ORDER BY id DESC LIMIT ?1"
    ).map_err(|e| e.to_string())?;
    
    let messages = stmt.query_map([limit], |row| {
        Ok(ChatMessage {
            id: row.get(0)?,
            role: row.get(1)?,
            content: row.get(2)?,
            timestamp: row.get(3)?,
        })
    }).map_err(|e| e.to_string())?;
    
    let mut result = Vec::new();
    for message in messages {
        result.push(message.map_err(|e| e.to_string())?);
    }
    
    result.reverse();
    Ok(result)
}

#[tauri::command]
fn clear_chat_history(app_handle: tauri::AppHandle) -> Result<String, String> {
    let conn = init_database(&app_handle).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM chat_history", []).map_err(|e| e.to_string())?;
    Ok("History cleared".to_string())
}

#[tauri::command]
fn get_settings(app_handle: tauri::AppHandle) -> Result<UserSettings, String> {
    let conn = init_database(&app_handle).map_err(|e| e.to_string())?;
    
    let settings = conn.query_row(
        "SELECT id, theme, voice_enabled, ai_mode FROM user_settings LIMIT 1",
        [],
        |row| {
            Ok(UserSettings {
                id: row.get(0)?,
                theme: row.get(1)?,
                voice_enabled: row.get::<_, i64>(2)? == 1,
                ai_mode: row.get(3)?,
            })
        },
    ).map_err(|e| e.to_string())?;
    
    Ok(settings)
}

#[tauri::command]
fn update_settings(app_handle: tauri::AppHandle, theme: String, voice_enabled: bool, ai_mode: String) -> Result<String, String> {
    let conn = init_database(&app_handle).map_err(|e| e.to_string())?;
    
    conn.execute(
        "UPDATE user_settings SET theme = ?1, voice_enabled = ?2, ai_mode = ?3 WHERE id = 1",
        [&theme, &(if voice_enabled { "1".to_string() } else { "0".to_string() }), &ai_mode],
    ).map_err(|e| e.to_string())?;
    
    Ok("Settings updated".to_string())
}

#[tauri::command]
async fn start_voice_listening() -> Result<AiResponse, String> {
    // In a real implementation, this would trigger STT
    // For now, we return a placeholder to indicate listening started
    // The frontend should use Web Speech API or similar
    Ok(AiResponse {
        text: "".to_string(),
        action: None,
    })
}

#[tauri::command]
async fn process_voice_command(
    input: String,
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
) -> Result<String, String> {
    println!("🎤 Voice Command: {}", input);
    
    // 1. Check for Automation Commands (Smart Processing)
    let lower_input = input.to_lowercase();
    if lower_input.starts_with("open ") || lower_input.starts_with("открой ") || lower_input.starts_with("запусти ") {
        let app_name = if lower_input.starts_with("open ") {
            lower_input.trim_start_matches("open ").trim()
        } else if lower_input.starts_with("открой ") {
            lower_input.trim_start_matches("открой ").trim()
        } else {
            lower_input.trim_start_matches("запусти ").trim()
        };
        
        match Automation::open_app(app_name) {
            Ok(msg) => {
                let _ = system_speak(format!("Opening {}", app_name));
                return Ok(format!("Opening {}", app_name));
            },
            Err(e) => {
                println!("Automation error: {}", e);
                // Fallback to AI if automation fails
            }
        }
    }

    // 2. Process via AI Core
    let ai_manager = state.ai_manager.lock().await;
    let response = ai_manager.process_input(input.clone()).await;

    // Execute Action if present
    if let Some(action) = &response.action {
        match action.type_.as_str() {
            "open_url" => {
                let _ = commands::open_url(&action.data);
            },
            "shell_exec" => {
                let _ = commands::execute_system_command(&action.data);
            },
            "open_app" => {
                let _ = Automation::open_app(&action.data);
            },
            "propose_learning" => {
                // Frontend handles this by showing a modal
            },
            _ => {}
        }
    }

    // Speak Response
    let _ = system_speak(response.text.clone());

    // Save to History (SQLite for privacy of chat logs)
    let _ = save_chat_message(app_handle.clone(), "user".to_string(), input);
    let _ = save_chat_message(app_handle.clone(), "ai".to_string(), response.text.clone());

    Ok(response.text)
}

#[tauri::command]
async fn learn_command(
    command: String,
    action_type: String,
    action_data: String,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    let ai_manager = state.ai_manager.lock().await;
    
    // Save to MongoDB (Cloud)
    if let Some(client) = &ai_manager.mongo_client {
        let db = client.database("monarch_db");
        let collection = db.collection::<bson::Document>("learned_commands");
        
        let doc = bson::doc! {
            "command": command.to_lowercase(),
            "action_type": &action_type,
            "action_data": &action_data,
            "created_at": bson::DateTime::now(),
        };
        
        let _ = collection.insert_one(doc, None).await.map_err(|e| e.to_string());
    }

    // Save to SQLite (Local Backup)
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO learned_commands (trigger_phrase, action_type, action_data) VALUES (?1, ?2, ?3)",
        [&command.to_lowercase(), &action_type, &action_data],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_handle = app.handle();
            
            // Initialize Database
            let app_dir = app_handle.path().app_data_dir().unwrap();
            std::fs::create_dir_all(&app_dir).unwrap();
            let db_path = app_dir.join("monarch.db");
            
            let conn = Connection::open(&db_path).unwrap();
            conn.execute(
                "CREATE TABLE IF NOT EXISTS chat_history (
                    id INTEGER PRIMARY KEY,
                    role TEXT NOT NULL,
                    content TEXT NOT NULL,
                    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
                )",
                [],
            ).unwrap();
            
            conn.execute(
                "CREATE TABLE IF NOT EXISTS learned_commands (
                    trigger_phrase TEXT PRIMARY KEY,
                    action_type TEXT NOT NULL,
                    action_data TEXT NOT NULL
                )",
                [],
            ).unwrap();

            // Initialize AI Manager (Async)
            tauri::async_runtime::block_on(async {
                let ai_manager = AiManager::new(&app_handle).await;
                app.manage(AppState {
                    ai_manager: tokio::sync::Mutex::new(ai_manager),
                });
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            system_speak,
            system_notify,
            save_chat_message,
            get_chat_history,
            clear_chat_history,
            get_settings,
            update_settings,
            process_voice_command,
            learn_command,
            start_voice_listening
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
