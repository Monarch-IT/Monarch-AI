#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai_core;
mod automation;
mod commands;
mod local_ai;
mod tts;
mod system_commands;
mod command_executor;
mod cloud_sync;
mod learning_engine;

use tauri::Manager;
use std::process::Command;
use std::os::windows::process::CommandExt;
use rusqlite::{Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use ai_core::AiManager;
use local_ai::AiResponse;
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
    tts_engine: Mutex<tts::TtsEngine>,
    local_ai: Mutex<local_ai::LocalAI>,
    learning_engine: Mutex<learning_engine::LearningEngine>,
    pending_learning: Mutex<Option<String>>,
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
        "CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            theme TEXT NOT NULL,
            voice_enabled INTEGER NOT NULL,
            ai_mode TEXT NOT NULL
        )",
        [],
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS learned_commands (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            trigger_phrase TEXT NOT NULL UNIQUE,
            action_type TEXT NOT NULL,
            action_data TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )",
        [],
    )?;

    Ok(conn)
}

// Tauri Commands
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Привет, {}! Добро пожаловать в Monarch AI!", name)
}

#[tauri::command]
async fn system_speak(text: String, _voice: Option<String>, state: tauri::State<'_, AppState>) -> Result<String, String> {
    let tts = state.tts_engine.lock().await;
    tts.speak(&text).await?;
    Ok("Speaking...".to_string())
}

#[tauri::command]
fn get_voices() -> Vec<String> {
    vec!["System Default".to_string()]
}

#[tauri::command]
fn system_notify(title: String, body: String) -> Result<(), String> {
    println!("Notification: {} - {}", title, body);
    Ok(())
}

#[tauri::command]
async fn save_chat_message(role: String, content: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    
    let timestamp = chrono::Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO chat_history (role, content, timestamp) VALUES (?1, ?2, ?3)",
        [&role, &content, &timestamp],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn get_chat_history(state: tauri::State<'_, AppState>) -> Result<Vec<ChatMessage>, String> {
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, role, content, timestamp FROM chat_history ORDER BY id DESC LIMIT 50")
        .map_err(|e| e.to_string())?;
    
    let messages = stmt.query_map([], |row| {
        Ok(ChatMessage {
            id: row.get(0)?,
            role: row.get(1)?,
            content: row.get(2)?,
            timestamp: row.get(3)?,
        })
    }).map_err(|e| e.to_string())?
    .collect::<Result<Vec<_>, _>>()
    .map_err(|e| e.to_string())?;
    
    Ok(messages)
}

#[tauri::command]
async fn clear_chat_history(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM chat_history", []).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn get_settings(state: tauri::State<'_, AppState>) -> Result<UserSettings, String> {
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, theme, voice_enabled, ai_mode FROM settings LIMIT 1")
        .map_err(|e| e.to_string())?;
    
    let settings = stmt.query_row([], |row| {
        Ok(UserSettings {
            id: row.get(0)?,
            theme: row.get(1)?,
            voice_enabled: row.get::<_, i64>(2)? == 1,
            ai_mode: row.get(3)?,
        })
    }).unwrap_or(UserSettings {
        id: None,
        theme: "dark".to_string(),
        voice_enabled: true,
        ai_mode: "local".to_string(),
    });
    
    Ok(settings)
}

#[tauri::command]
async fn update_settings(settings: UserSettings, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    
    conn.execute(
        "INSERT OR REPLACE INTO settings (id, theme, voice_enabled, ai_mode) VALUES (1, ?1, ?2, ?3)",
        [&settings.theme, &(settings.voice_enabled as i64).to_string(), &settings.ai_mode],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn learn_command(
    command: String,
    action_type: String,
    action_data: String,
    state: tauri::State<'_, AppState>,
) -> Result<(), String> {
    let ai_manager = state.ai_manager.lock().await;
    
    // Save to MongoDB (Cloud) if available
    if let Some(client) = &ai_manager.mongo_client {
        let db = client.database("monarch_db");
        let collection = db.collection::<bson::Document>("learned_commands");
        
        let doc = bson::doc! {
            "command": command.to_lowercase(),
            "action_type": &action_type,
            "action_data": &action_data,
            "created_at": bson::DateTime::now(),
        };
        
        let _ = collection.insert_one(doc, None).await;
    }

    // Save to SQLite (Local Backup)
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO learned_commands (trigger_phrase, action_type, action_data) VALUES (?1, ?2, ?3)",
        [&command.to_lowercase(), &action_type, &action_data],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn start_voice_listening(_state: tauri::State<'_, AppState>) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn start_recording(_state: tauri::State<'_, AppState>) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn stop_recording_and_transcribe(_state: tauri::State<'_, AppState>) -> Result<String, String> {
    Ok("".to_string())
}

// System Commands
#[tauri::command]
async fn create_file_command(path: String) -> Result<String, String> {
    system_commands::create_file(&path)
}

#[tauri::command]
async fn delete_file_command(path: String) -> Result<String, String> {
    system_commands::delete_file(&path)
}

#[tauri::command]
async fn open_file_command(path: String) -> Result<String, String> {
    system_commands::open_file(&path)
}

#[tauri::command]
async fn set_volume_command(level: u32) -> Result<String, String> {
    system_commands::set_volume(level)
}

#[tauri::command]
async fn mute_volume_command() -> Result<String, String> {
    system_commands::mute_volume()
}

#[tauri::command]
async fn switch_desktop_command(direction: String) -> Result<String, String> {
    system_commands::switch_virtual_desktop(&direction)
}

#[tauri::command]
async fn scan_apps_command() -> Result<Vec<String>, String> {
    system_commands::scan_installed_apps()
}

#[tauri::command]
async fn launch_app_command(app_name: String) -> Result<String, String> {
    system_commands::launch_app(&app_name)
}

#[tauri::command]
async fn open_website_command(url: String) -> Result<String, String> {
    system_commands::open_website(&url)
}

#[tauri::command]
async fn chat_with_ai(message: String, context: Option<String>, state: tauri::State<'_, AppState>) -> Result<String, String> {
    // 0. Check if we are in learning mode (User is answering a previous question)
    {
        let mut pending = state.pending_learning.lock().await;
        if let Some(trigger) = pending.take() {
            // User input 'message' is the action for 'trigger'
            // We need to ask AI to parse this action to get command/target
            let local_ai = state.local_ai.lock().await;
            let parse_prompt = format!("User wants to map command '{}' to action '{}'. Convert this action to JSON command.", trigger, message);
            let ai_response = local_ai.ask(&parse_prompt, None).await?;
            
            if let (Some(cmd), Some(target)) = (ai_response.command, ai_response.target) {
                // Learn it
                let mut learning_engine = state.learning_engine.lock().await;
                learning_engine.learn_command(trigger.clone(), cmd.clone(), target.clone()).await;
                
                let response = format!("Понял! Теперь команда '{}' будет выполнять: {}", trigger, message);
                let tts = state.tts_engine.lock().await;
                let _ = tts.speak(&response).await;
                
                // Execute it immediately
                let _ = command_executor::execute(&cmd, &target).await;
                return Ok(response);
            }
        }
    }

    // 1. Check for learned/seeded commands first (Fuzzy Match)
    let known_command = {
        let learning_engine = state.learning_engine.lock().await;
        learning_engine.find_command(&message).cloned()
    };

    if let Some(cmd) = known_command {
        println!("⚡ Found learned command: {} -> {} ({})", message, cmd.command, cmd.target);
        
        // Execute directly
        match command_executor::execute(&cmd.command, &cmd.target).await {
            Ok(msg) => {
                // Record success to reinforce
                let mut learning_engine = state.learning_engine.lock().await;
                learning_engine.record_success(&cmd.trigger).await;
                
                // Speak success message
                let tts = state.tts_engine.lock().await;
                let _ = tts.speak(&msg).await;
                return Ok(msg);
            }
            Err(e) => println!("❌ Learned command failed: {}", e),
        }
    }

    // 2. Ask Local AI with context
    let local_ai = state.local_ai.lock().await;
    let ai_response = local_ai.ask(&message, context.as_deref()).await?;

    // 3. Handle Question (Unknown Command)
    if ai_response.r#type == "question" {
        let mut pending = state.pending_learning.lock().await;
        *pending = Some(message.clone());
        
        let response_text = ai_response.response.clone().unwrap_or("Я не понял команду. Что мне сделать?".to_string());
        let tts = state.tts_engine.lock().await;
        let _ = tts.speak(&response_text).await;
        return Ok(response_text);
    }

    // 4. Speak the response
    let response_text = ai_response.response.clone().unwrap_or_default();
    let tts = state.tts_engine.lock().await;
    let _ = tts.speak(&response_text).await;

    // 5. Execute command if present
    if ai_response.r#type == "action" {
        if let (Some(cmd), Some(target)) = (ai_response.command.clone(), ai_response.target.clone()) {
            println!("🤖 Executing command: {} -> {}", cmd, target);
            match command_executor::execute(&cmd, &target).await {
                Ok(msg) => {
                    println!("✅ Command success: {}", msg);
                    
                    // Learn successful command
                    let mut learning_engine = state.learning_engine.lock().await;
                    learning_engine.learn_command(
                        message.clone(),
                        cmd.clone(),
                        target.clone()
                    ).await;
                    println!("📚 Learned command: {}", message);
                }
                Err(e) => println!("❌ Command failed: {}", e),
            }
        }
    }

    // 6. Return text to frontend
    Ok(response_text)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_handle = app.handle();

            // Auto-launch Ollama (Hidden)
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            let _ = Command::new("ollama")
                .arg("serve")
                .creation_flags(CREATE_NO_WINDOW)
                .spawn();
            println!("🚀 Ollama started in background");
            
            // Initialize Database
            let _ = init_database(&app_handle);

            // Initialize AI Manager (Async)
            let app_handle_clone = app_handle.clone();
            let (ai_manager, local_ai) = tauri::async_runtime::block_on(async move {
                let ai_manager = AiManager::new(&app_handle_clone).await;
                
                // Initialize Local AI
                let app_data_dir = app_handle_clone.path().app_data_dir().unwrap();
                let db_path = app_data_dir.join("monarch.db");
                let local_ai = local_ai::LocalAI::new(db_path);
                
                (ai_manager, local_ai)
            });

            let tts_engine = tts::TtsEngine::new();
            
            // Initialize Learning Engine
            // Initialize Learning Engine
            let learning_engine = tauri::async_runtime::block_on(async {
                let mut engine = learning_engine::LearningEngine::new().await;
                engine.seed_default_commands().await;
                engine
            });

            app.manage(AppState {
                ai_manager: tokio::sync::Mutex::new(ai_manager),
                tts_engine: tokio::sync::Mutex::new(tts_engine),
                local_ai: tokio::sync::Mutex::new(local_ai),
                learning_engine: tokio::sync::Mutex::new(learning_engine),
                pending_learning: tokio::sync::Mutex::new(None),
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            system_speak,
            get_voices,
            system_notify,
            save_chat_message,
            get_chat_history,
            clear_chat_history,
            get_settings,
            update_settings,
            learn_command,
            start_voice_listening,
            chat_with_ai,
            start_recording,
            stop_recording_and_transcribe,
            open_url,
            execute_system_command,
            create_file_command,
            delete_file_command,
            open_file_command,
            set_volume_command,
            mute_volume_command,
            switch_desktop_command,
            scan_apps_command,
            launch_app_command,
            open_website_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
