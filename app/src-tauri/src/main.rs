#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#![windows_subsystem = "windows"]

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
mod process_manager;
mod memory;
mod agent_core;
mod input_simulation;
mod neural_bridge;

use crate::vision_engine::VisionEngine;
use tauri::{Manager, WebviewWindow, Emitter};
use std::process::Command;
use tokio::sync::Mutex;
use rusqlite::{Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use serde_json::json;
use crate::ai_core::AiManager;
use crate::commands::{open_url, execute_system_command};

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
    local_ai: std::sync::Arc<Mutex<local_ai::LocalAI>>,
    learning_engine: Mutex<learning_engine::LearningEngine>,
    pending_learning: Mutex<Option<String>>,
    is_speaking: Mutex<bool>,
    agent_core: std::sync::Arc<Mutex<agent_core::AgentCore>>,
}

// Initialize database
fn init_database(app_handle: &tauri::AppHandle) -> Result<Connection, rusqlite::Error> {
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

    conn.execute(
        "CREATE TABLE IF NOT EXISTS knowledge_base (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            content TEXT NOT NULL,
            source TEXT,
            importance INTEGER DEFAULT 1,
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
async fn system_speak(text: String, _voice: Option<String>, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    
    // Set is_speaking to true and notify frontend
    {
        let mut speaking = state.is_speaking.lock().await;
        *speaking = true;
    }
    let _ = app.emit("tts-status", json!({"speaking": true}));

    let tts = state.tts_engine.lock().await;
    let result = tts.speak(&text).await;
    
    // Set is_speaking back to false and notify frontend
    {
        let mut speaking = state.is_speaking.lock().await;
        *speaking = false;
    }
    let _ = app.emit("tts-status", json!({"speaking": false}));

    result?;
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
async fn save_chat_message(role: String, content: String, app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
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
async fn get_chat_history(app: tauri::AppHandle) -> Result<Vec<ChatMessage>, String> {
    let state = app.state::<AppState>();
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
async fn clear_chat_history(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let ai_manager = state.ai_manager.lock().await;
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM chat_history", []).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn get_settings(app: tauri::AppHandle) -> Result<UserSettings, String> {
    let state = app.state::<AppState>();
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
async fn update_settings(settings: UserSettings, app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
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
    app: tauri::AppHandle,
) -> Result<(), String> {
    let state = app.state::<AppState>();
    let ai_manager = state.ai_manager.lock().await;
    
    // Save to SQLite (Local Backup)
    let conn = Connection::open(&ai_manager.db_path).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO learned_commands (trigger_phrase, action_type, action_data) VALUES (?1, ?2, ?3)",
        [&command.to_lowercase(), &action_type, &action_data],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn start_voice_listening(_app: tauri::AppHandle) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn start_recording(_app: tauri::AppHandle) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn stop_recording_and_transcribe(_app: tauri::AppHandle) -> Result<String, String> {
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

fn is_admin() -> bool {
    #[cfg(windows)]
    {
        use std::process::Command;
        let output = Command::new("net")
            .arg("session")
            .output();
        match output {
            Ok(out) => out.status.success(),
            Err(_) => false,
        }
    }
    #[cfg(not(windows))]
    {
        true // Assume true for other OS for now
    }
}

#[tauri::command]
async fn chat_with_ai(message: String, initial_context: Option<String>, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    use crate::intent_parser::{IntentParser, Intent, intent_to_command};
    println!("📥 Incoming Message: '{}'", message);
    
    // ANTI-ECHO: Don't process if we are currently speaking
    {
        let speaking = state.is_speaking.lock().await;
        if *speaking {
            println!("🔇 AI is speaking, ignoring input to prevent loop.");
            return Ok("Speaking...".to_string());
        }
    }
    
    // Check if we are in learning mode
    {
        let mut pending = state.pending_learning.lock().await;
        if let Some(trigger) = pending.take() {
            let intent = IntentParser::parse(&message);
            if let Some((cmd, target)) = intent_to_command(&intent) {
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

    let mut context = initial_context;
    let mut last_response = String::new();
    let mut steps_count = 0;
    let mut inner_message = String::new();
    const MAX_STEPS: u32 = 25;

    loop {
        steps_count += 1;
        if steps_count > MAX_STEPS {
             let msg = format!("Достигнут предел шагов ({}). Последнее действие: {}", MAX_STEPS, last_response);
             let _ = app.emit("agent-log", json!({"type": "error", "message": msg}));
             return Ok(msg);
        }

        // Emit current status to Agent Monitor
        let _ = app.emit("agent-status", json!({
            "step": steps_count,
            "maxSteps": MAX_STEPS,
            "status": "thinking"
        }));

        // PRIORITY: Check Intent Parser FIRST (only on first step)
        if steps_count == 1 {
            let intent = IntentParser::parse(&message);
            
            if !is_admin() {
                let _ = app.emit("agent-log", json!({"type": "warning", "message": "Приложение запущено без прав администратора. Некоторые функции (PyCharm, системные настройки) могут не работать."}));
            }
            
            if intent != Intent::Unknown {
                if let Intent::Chat(response_text) = intent {
                    let tts = state.tts_engine.lock().await;
                    let _ = tts.speak(&response_text).await;
                    return Ok(response_text);
                }

                if intent == Intent::ActivateWorkMode {
                    if let Some(agent_win) = app.get_webview_window("agent") {
                        let _ = agent_win.show();
                        let _ = agent_win.set_focus();
                        let response = "Режим работы активирован. Слушаю ваши команды.".to_string();
                        let tts = state.tts_engine.lock().await;
                        let _ = tts.speak(&response).await;
                        return Ok(response);
                    }
                }

                if let Intent::Agent(cmd) = intent {
                    if let Some(agent_win) = app.get_webview_window("agent") {
                        let _ = agent_win.show();
                        let _ = agent_win.set_focus();
                    }
                    let _ = app.emit("agent-log", json!({"type": "info", "message": format!("🚀 Starting Autonomous Task: {}", cmd)}));
                    
                    // LEVEL 5 AI: Hand off to Autonomous Agent Core
                    let agent = state.agent_core.lock().await;
                    // We spawn this to not block the main command handler? 
                    // Turi commands are async, but long running tasks should probably be spawned if we want the command to return.
                    // However, start_task is async. If we await it, the frontend waits for the return.
                    // For "Fire and Forget" behavior (so UI doesn't freeze waiting for full task):
                    let app_handle = app.clone();
                    let cmd_clone = cmd.clone();
                    let agent_core = state.agent_core.clone(); // Arc<Mutex<AgentCore>> in AppState? Check AppState definition.
                    
                    // Actually, let's keep it simple first. Await it.
                    // If the user wants async, they get a loading spinner. But the agent emits events, so it's fine.
                    // Wait! start_task runs a loop. If we await it, the initial 'chat_with_ai' call never returns until task is done.
                    // This is acceptable for now given the UI design (it shows logs).
                    agent.start_task(&app, cmd.clone()).await;
                    
                    return Ok("Task completed.".to_string());
                } else if let Some((cmd, target)) = intent_to_command(&intent) {
                    if let Ok(msg) = command_executor::execute(&cmd, &target).await {
                        let mut learning_engine = state.learning_engine.lock().await;
                        learning_engine.learn_command(message.clone(), cmd.clone(), target.clone()).await;
                        let tts = state.tts_engine.lock().await;
                        let _ = tts.speak(&msg).await;
                        return Ok(msg);
                    }
                }
            }
        }

        let current_msg = if steps_count == 1 && !inner_message.is_empty() { &inner_message } else { &message };

        // AI Thinking
        println!("🤖 AI Thinking (Step {})...", steps_count);
        let ai_response = {
            let mut local_ai = state.local_ai.lock().await;
            local_ai.ask(&app, current_msg, context.as_deref()).await?
        };

        let response_text = ai_response.response.clone();
        let action = ai_response.action.clone().unwrap_or_default();
        let target = ai_response.target.clone().unwrap_or_default();
        let show_agent = ai_response.show_agent.unwrap_or(false);

        // Control Agent Window visibility
        if show_agent {
            if let Some(agent_win) = app.get_webview_window("agent") {
                let _ = agent_win.show();
                let _ = agent_win.set_focus();
            }
        }

        // Emit AI's action and response to the frontend
        let _ = app.emit("agent-action", json!({
            "step": steps_count,
            "response": response_text,
            "action": action,
            "target": target
        }));

        if action.is_empty() || action == "null" {
            let tts = state.tts_engine.lock().await;
            let _ = tts.speak(&response_text).await;
            let _ = app.emit("agent-status", json!({"status": "idle"}));
            return Ok(response_text);
        }

        // Handle Actions with Visual Delay
        // Handle Actions with Visual Delay
        // SILENCED: User requested less verbosity. Only speak final result.
        // let tts = state.tts_engine.lock().await;
        // let _ = tts.speak(&response_text).await;
        // drop(tts);
        
        // Removed artificial delay for 0.2s responsiveness
        // tokio::time::sleep(std::time::Duration::from_millis(1500)).await;

        println!("🤖 Executing Action: {} -> {}", action, target);
        let _ = app.emit("agent-log", json!({"type": "action", "message": format!("Executing: {} {}", action, target)}));

        match action.as_str() {
            "get_dom" => {
                let vision = vision_engine::VisionEngine::new();
                let dom = if target.is_empty() { vision.get_desktop_tree() } else { vision.get_window_tree(&target) };
                if let Ok(tree) = dom {
                    // Optimization: Only emit if tree is reasonable size or critical update
                    // For now, we emit but vision_engine is already optimized to be shallower.
                    let _ = app.emit("dom-update", &tree);
                    
                    // Optimization: Don't serialize massive JSON into context string if not needed
                    // Let's truncate or summarize for the prompt context to save tokens/time
                    let json_str = serde_json::to_string(&tree).unwrap_or_default();
                    let truncated_json = if json_str.len() > 10000 {
                         format!("{}... [TRUNCATED]", &json_str[..10000])
                    } else {
                        json_str
                    };

                    context = Some(format!("Action 'get_dom' executed. Visible UI:\n{}", truncated_json));
                    continue; 
                }
            },
            "web_search" => {
                let query = ai_response.query.clone().unwrap_or(target.clone());
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Searching web for: {}", query)}));
                
                let client = reqwest::Client::new();
                let search_url = format!("https://duckduckgo.com/html/?q={}", urlencoding::encode(&query));
                if let Ok(resp) = client.get(search_url).send().await {
                    if let Ok(text) = resp.text().await {
                        let snippet = text.chars().take(2000).collect::<String>();
                        context = Some(format!("Web Search Results for {}: {}", query, snippet));
                        continue;
                    }
                }
                context = Some(format!("Could not find info for {}", query));
                continue;
            },
            "programming" | "lab_work" | "social_auto" => {
                // Future autonomous logic placeholders
                // For now, we continue steps so AI can reason with DOM
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Starting autonomous task: {}", action)}));
                continue;
            },
            "wait" => {
                let ms = target.parse::<u64>().unwrap_or(2000);
                tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
                continue;
            },
            "type" => {
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Typing: {}", target)}));
                crate::input_simulation::InputSimulator::type_text(&target);
                // Maybe press enter if target ends with newline? 
                // For now, let's assume specific "press_enter" action or just separate typing.
                // Or better, check if the previous thought implied sending.
                // But the user prompt example had explicit "Click Send" step or "Enter".
                // Let's add a rule: if text contains "\n", press enter? No, explicit is better.
                context = Some(format!("Typed text: '{}'", target));
                continue;
            },
            "press_key" => {
                 if target.to_lowercase() == "enter" {
                     crate::input_simulation::InputSimulator::press_enter();
                     context = Some("Pressed Enter".to_string());
                 }
                 continue;
            },
            "click" => {
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Clicking: {}", target)}));
                let result = {
                    let vision = VisionEngine::new();
                    vision.click_element(&target)
                };
                
                match result {
                    Ok(_) => {
                        context = Some(format!("Clicked on element '{}'", target));
                    }
                    Err(e) => {
                         let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Click failed: {}", e)}));
                         context = Some(format!("Failed to click '{}': {}", target, e));
                    }
                }
                continue;
            },
            _ => {
                let _ = command_executor::execute(&action, &target).await;
                context = Some(format!("Action '{}' with target '{}' executed successfully. Proceed to next step.", action, target));
            }
        }
        let _ = app.emit("agent-status", json!({"status": "idle"}));
        return Ok(response_text);
    }
}

#[tauri::command]
async fn get_os_dom(window_title: Option<String>, _app: tauri::AppHandle) -> Result<vision_engine::UiNode, String> {
    let vision = vision_engine::VisionEngine::new();
    if let Some(title) = window_title {
        vision.get_window_tree(&title)
    } else {
        vision.get_desktop_tree()
    }
}


#[tauri::command]
async fn save_knowledge(category: String, content: String, source: Option<String>, app_handle: tauri::AppHandle) -> Result<(), String> {
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    let db_path = app_data_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    conn.execute(
        "INSERT INTO knowledge_base (category, content, source) VALUES (?1, ?2, ?3)",
        [category, content, source.unwrap_or_default()],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn query_knowledge(query: String, app_handle: tauri::AppHandle) -> Result<Vec<Value>, String> {
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    let db_path = app_data_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let mut stmt = conn.prepare("SELECT id, category, content, source, created_at FROM knowledge_base WHERE content LIKE ?1 OR category LIKE ?1")
        .map_err(|e| e.to_string())?;
    
    let search_pattern = format!("%{}%", query);
    let rows = stmt.query_map([search_pattern], |row| {
        Ok(json!({
            "id": row.get::<_, i64>(0)?,
            "category": row.get::<_, String>(1)?,
            "content": row.get::<_, String>(2)?,
            "source": row.get::<_, String>(3)?,
            "created_at": row.get::<_, String>(4)?,
        }))
    }).map_err(|e| e.to_string())?;
    
    let mut results = Vec::new();
    for row in rows {
        results.push(row.map_err(|e| e.to_string())?);
    }
    
    Ok(results)
}

#[tauri::command]
async fn delete_knowledge(id: i64, app_handle: tauri::AppHandle) -> Result<(), String> {
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    let db_path = app_data_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    conn.execute("DELETE FROM knowledge_base WHERE id = ?1", [id]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn update_persona(skin: String, app_handle: tauri::AppHandle) -> Result<(), String> {
    // Save persona to settings table
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| e.to_string())?;
    let db_path = app_data_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    conn.execute("UPDATE settings SET theme = ?1 WHERE id = 1", [skin]).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn ask_neural_cortex(endpoint: String, data: String) -> Result<String, String> {
    let bridge = neural_bridge::NeuralBridge::new();
    match endpoint.as_str() {
        "literary" => bridge.generate_literary(&data).await.map_err(|e| e.to_string()),
        "math" => bridge.solve_math(&data).await.map_err(|e| e.to_string()),
        _ => Err("Unknown endpoint".to_string()),
    }
}

#[tauri::command]
async fn agent_click(automation_id: String, _app: tauri::AppHandle) -> Result<(), String> {
    let vision = vision_engine::VisionEngine::new();
    vision.click_element(&automation_id)
}

#[tauri::command]
async fn agent_type(automation_id: String, text: String, _app: tauri::AppHandle) -> Result<(), String> {
    let vision = vision_engine::VisionEngine::new();
    vision.type_text(&automation_id, &text)
}

#[tauri::command]
async fn activate_work_mode(app_handle: tauri::AppHandle) -> Result<String, String> {
    if let Some(agent_win) = app_handle.get_webview_window("agent") {
        let _ = agent_win.show();
        let _ = agent_win.set_focus();
        Ok("Режим работы активирован. Запускаю ИИ-агента.".to_string())
    } else {
        Err("Окно агента не найдено".to_string())
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_handle = app.handle();
            let _ = init_database(&app_handle);

            let app_handle_clone = app_handle.clone();
            let (ai_manager, local_ai) = tauri::async_runtime::block_on(async move {
                let ai_manager = AiManager::new(&app_handle_clone).await;
                let app_data_dir = app_handle_clone.path().app_data_dir().unwrap();
                let db_path = app_data_dir.join("monarch.db");
                let local_ai = local_ai::LocalAI::new(db_path);
                (ai_manager, local_ai)
            });

            let tts_engine = tts::TtsEngine::new();
            let learning_engine = tauri::async_runtime::block_on(async {
                let mut engine = learning_engine::LearningEngine::new().await;
                engine.seed_default_commands().await;
                engine
            });

            let local_ai = std::sync::Arc::new(tokio::sync::Mutex::new(local_ai));
            let memory_system = std::sync::Arc::new(memory::MemorySystem::new(app_handle.path().app_data_dir().unwrap()));
            let agent_core = std::sync::Arc::new(tokio::sync::Mutex::new(agent_core::AgentCore::new(local_ai.clone(), memory_system)));

            let _app_handle_clone = app_handle.clone();
            app.manage(AppState {
                ai_manager: tokio::sync::Mutex::new(ai_manager),
                tts_engine: tokio::sync::Mutex::new(tts_engine),
                local_ai: local_ai, 
                learning_engine: tokio::sync::Mutex::new(learning_engine),
                pending_learning: tokio::sync::Mutex::new(None),
                is_speaking: tokio::sync::Mutex::new(false),
                agent_core: agent_core,
            });

            // Auto-load models in background with retry logic and Process Manager
            let app_handle_bg = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                // First, ensure Ollama is running
                if let Err(e) = process_manager::ProcessManager::ensure_ollama_running() {
                     eprintln!("❌ Process Manager Error: {}", e);
                }
                process_manager::ProcessManager::launch_neural_cortex();

                let state = app_handle_bg.state::<AppState>();
                let mut attempts = 0;
                loop {
                    let mut local_ai = state.local_ai.lock().await;
                    match local_ai.load_model(&app_handle_bg).await {
                        Ok(_) => {
                            println!("✅ AI Model loaded successfully.");
                            break;
                        }
                        Err(e) => {
                            attempts += 1;
                            eprintln!("⚠️ Failed to load AI model (Attempt {}/10): {}", attempts, e);
                            if attempts >= 10 {
                                eprintln!("❌ Allocating final failure for AI loading.");
                                break;
                            }
                        }
                    }
                    drop(local_ai); // Release lock before sleeping
                    tokio::time::sleep(std::time::Duration::from_secs(3)).await;
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            system_speak, get_voices, system_notify,
            save_chat_message, get_chat_history, clear_chat_history,
            get_settings, update_settings, learn_command,
            start_voice_listening, chat_with_ai, start_recording,
            stop_recording_and_transcribe, open_url, execute_system_command,
            create_file_command, delete_file_command, open_file_command,
            set_volume_command, mute_volume_command, switch_desktop_command,
            scan_apps_command, launch_app_command, open_website_command,
            get_os_dom, agent_click, agent_type, activate_work_mode, ask_neural_cortex,
            save_knowledge, query_knowledge, delete_knowledge, update_persona
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
