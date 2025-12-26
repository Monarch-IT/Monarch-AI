#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai_core;
mod automation;
mod commands;
mod local_ai;
mod tts;
mod system_commands;
mod command_executor;
mod learning_engine;
mod intent_parser;
mod vision_engine;

use tauri::Manager;
use std::process::Command;
use std::os::windows::process::CommandExt;
use rusqlite::{Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use ai_core::AiManager;
use commands::{open_url, execute_system_command};
use tokio::sync::Mutex;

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
    vision_engine: Mutex<vision_engine::VisionEngine>,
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
    
    // Save to SQLite (Local) logic continues below...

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
    use crate::intent_parser::{IntentParser, Intent, intent_to_command};
    
    println!("📥 Incoming Message: '{}'", message);
    
    // 0. Pre-process to see what IntentParser sees
    let test_intent = IntentParser::parse(&message);
    println!("🔍 Debug: Message after IntentParser pre-strip: '{:?}'", test_intent);

    // 0. Check if we are in learning mode (User is answering a previous question)
    {
        let mut pending = state.pending_learning.lock().await;
        if let Some(trigger) = pending.take() {
            // User input 'message' is the action for 'trigger'
            // Try to parse the action using intent parser first
            let intent = IntentParser::parse(&message);
            
            if let Some((cmd, target)) = intent_to_command(&intent) {
                // Learn this mapping
                let mut learning_engine = state.learning_engine.lock().await;
                learning_engine.learn_command(trigger.clone(), cmd.clone(), target.clone()).await;
                
                let response = format!("Понял! Теперь команда '{}' будет выполнять: {}", trigger, message);
                let tts = state.tts_engine.lock().await;
                let _ = tts.speak(&response).await;
                
                // Execute it immediately
                let _ = command_executor::execute(&cmd, &target).await;
                return Ok(response);
            } else {
                // Fallback to AI parsing
                let local_ai = state.local_ai.lock().await;
                let parse_prompt = format!("User wants to map command '{}' to action '{}'. Convert this action to JSON command.", trigger, message);
                let ai_response = local_ai.ask(&parse_prompt, None).await?;
                
                if let (Some(cmd), Some(target)) = (ai_response.command, ai_response.target) {
                    let mut learning_engine = state.learning_engine.lock().await;
                    learning_engine.learn_command(trigger.clone(), cmd.clone(), target.clone()).await;
                    
                    let response = format!("Понял! Теперь команда '{}' будет выполнять: {}", trigger, message);
                    let tts = state.tts_engine.lock().await;
                    let _ = tts.speak(&response).await;
                    
                    let _ = command_executor::execute(&cmd, &target).await;
                    return Ok(response);
                }
            }
        }
    }

    // 1. PRIORITY: Check Intent Parser FIRST (keyword-based, instant)
    let intent = IntentParser::parse(&message);
    println!("🎯 Intent parsed: {:?}", intent);
    
    if intent != Intent::Unknown {
        // Handle Fast Path Chat Responses (e.g. Greetings)
        if let Intent::Chat(response_text) = intent {
            println!("💬 Fast Path Chat: '{}'", response_text);
            let tts = state.tts_engine.lock().await;
            let _ = tts.speak(&response_text).await;
            return Ok(response_text);
        }

        if let Some((cmd, target)) = intent_to_command(&intent) {
            println!("⚡ Intent matched! Executing: {} -> {}", cmd, target);
            
            match command_executor::execute(&cmd, &target).await {
                Ok(msg) => {
                    // Learn successful command for future use
                    let mut learning_engine = state.learning_engine.lock().await;
                    learning_engine.learn_command(message.clone(), cmd.clone(), target.clone()).await;
                    
                    // Speak success message
                    let tts = state.tts_engine.lock().await;
                    let _ = tts.speak(&msg).await;
                    return Ok(msg);
                }
                Err(e) => {
                    println!("❌ Intent command failed: {}, falling back to AI", e);
                }
            }
        }
    }

    // 2. Check for learned/seeded commands (Fuzzy Match)
    let known_command = {
        let learning_engine = state.learning_engine.lock().await;
        learning_engine.find_command(&message).cloned()
    };

    if let Some(cmd) = known_command {
        println!("📚 Found learned command: {} -> {} ({})", message, cmd.command, cmd.target);
        
        match command_executor::execute(&cmd.command, &cmd.target).await {
            Ok(msg) => {
                let mut learning_engine = state.learning_engine.lock().await;
                learning_engine.record_success(&cmd.trigger).await;
                
                let tts = state.tts_engine.lock().await;
                let _ = tts.speak(&msg).await;
                return Ok(msg);
            }
            Err(e) => println!("❌ Learned command failed: {}", e),
        }
    }

    // 3. Ask Local AI with context (last resort)
    println!("🤖 Calling AI for: '{}'", message);
    let local_ai = state.local_ai.lock().await;
    let ai_response = local_ai.ask(&message, context.as_deref()).await?;
    println!("🤖 AI Response: type={}, cmd={:?}, target={:?}", ai_response.r#type, ai_response.command, ai_response.target);

    // 4. Handle Pure Answer (Chat)
    if ai_response.r#type == "answer" {
        let response_text = ai_response.response.clone().unwrap_or_default();
        let tts = state.tts_engine.lock().await;
        let _ = tts.speak(&response_text).await;
        return Ok(response_text);
    }

    // 5. Handle Clarification/Unknown Command
    if ai_response.r#type == "question" {
        let mut pending = state.pending_learning.lock().await;
        *pending = Some(message.clone());
        
        let response_text = ai_response.response.clone().unwrap_or_else(|| {
             format!("Извините, я не распознал команду '{}'.", message)
        });
        
        let tts = state.tts_engine.lock().await;
        let _ = tts.speak(&response_text).await;
        return Ok(response_text);
    }

    // 5. Handle AI-provided command or AGENT step
    if ai_response.r#type == "action" || ai_response.r#type == "agent_step" {
        if let Some(cmd) = ai_response.command.clone() {
            let target = ai_response.target.clone().unwrap_or_default();
            let automation_id = ai_response.automation_id.clone().unwrap_or_default();
            let response_text = ai_response.response.clone().unwrap_or_default();
            
            // Speak first
            let tts = state.tts_engine.lock().await;
            let _ = tts.speak(&response_text).await;
            drop(tts);
            
            println!("🤖 Agent Action: {} -> {} (ID: {})", cmd, target, automation_id);
            
            match cmd.as_str() {
                "get_dom" => {
                    let vision = state.vision_engine.lock().await;
                    let dom = if target.is_empty() { vision.get_desktop_tree() } else { vision.get_window_tree(&target) };
                    if let Ok(tree) = dom {
                        let dom_json = serde_json::to_string(&tree).unwrap_or_default();
                        // Recursive call with DOM context for the NEXT step
                        println!("👁️ DOM captured. Recalling AI with context...");
                        return chat_with_ai(message, Some(dom_json), state).await;
                    }
                },
                "agent_click" => {
                    let vision = state.vision_engine.lock().await;
                    let _ = vision.click_element(&automation_id);
                },
                "agent_type" => {
                    let vision = state.vision_engine.lock().await;
                    let text = target.clone(); // In this context, target might be the text to type if automation_id is set
                    let _ = vision.type_text(&automation_id, &text);
                },
                "open_app" => {
                    // Use wait variant if it's an agent step
                    if ai_response.r#type == "agent_step" {
                        let _ = automation::Automation::open_app_and_wait(&target, &target);
                    } else {
                        let _ = command_executor::execute(&cmd, &target).await;
                    }
                },
                _ => {
                    let _ = command_executor::execute(&cmd, &target).await;
                }
            }

            // If it was an agent step, we should probably check if more steps are needed
            // but for now we return the verbal confirmation.
            return Ok(response_text);
        }
    }

    // 6. Return AI response text (for conversational queries)
    let response_text = ai_response.response.clone().unwrap_or_default();
    let tts = state.tts_engine.lock().await;
    let _ = tts.speak(&response_text).await;
    
    Ok(response_text)
}

#[tauri::command]
async fn get_os_dom(window_title: Option<String>, state: tauri::State<'_, AppState>) -> Result<vision_engine::UiNode, String> {
    let vision = state.vision_engine.lock().await;
    if let Some(title) = window_title {
        vision.get_window_tree(&title)
    } else {
        vision.get_desktop_tree()
    }
}

#[tauri::command]
async fn agent_click(automation_id: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let vision = state.vision_engine.lock().await;
    vision.click_element(&automation_id)
}

#[tauri::command]
async fn agent_type(automation_id: String, text: String, state: tauri::State<'_, AppState>) -> Result<(), String> {
    let vision = state.vision_engine.lock().await;
    vision.type_text(&automation_id, &text)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_handle = app.handle();

            // Start Ollama Sidecar (silently)
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                let _ = Command::new("ollama")
                    .arg("serve")
                    .creation_flags(0x08000000) // CREATE_NO_WINDOW
                    .spawn()
                    .map_err(|e| println!("⚠️ Failed to auto-start Ollama: {}", e));
            }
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
                let mut local_ai = local_ai::LocalAI::new(db_path);
                
                // Load Embedded Model (Mistral)
                println!("⏳ Loading embedded AI model...");
                if let Err(e) = local_ai.load_model(&app_handle_clone).await {
                    eprintln!("❌ Failed to load model: {}", e);
                } else {
                    println!("✅ Embedded AI model ready (STUB)");
                }
                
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
                vision_engine: tokio::sync::Mutex::new(vision_engine::VisionEngine::new()),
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
            open_website_command,
            get_os_dom,
            agent_click,
            agent_type
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
