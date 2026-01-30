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
mod neural_bridge;
mod db_util;
mod process_dom; // New module
mod vision_engine;
mod process_manager;
mod memory;
mod agent_core;
mod input_simulation;

mod oracle;
mod mouse_control;
mod system_cursor; // Correct placement
// mod native_inference; // Removed: using python_bridge instead
mod python_bridge; // Python AI Service Bridge


use crate::vision_engine::VisionEngine;
use tauri::{Manager, WebviewWindow, Emitter};
use tauri::{tray::TrayIconBuilder, menu::{Menu, MenuItem}, image::Image};
use std::sync::Arc;
use std::process::Command;
use tokio::sync::Mutex;
use crate::db_util::{CHAT_TABLE, KNOWLEDGE_TABLE, SETTINGS_TABLE, LEARNED_TABLE};
use redb::ReadableTable;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use crate::ai_core::AiManager;
use crate::commands::{open_url, execute_system_command};
use crate::process_dom::SystemSnapshot;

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
    db: std::sync::Arc<db_util::MonarchDB>,
    python_bridge: std::sync::Arc<python_bridge::PythonBridge>,
}

// Database initialization logic moved to db_util.rs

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
    let db = state.db.db();
    
    let timestamp = chrono::Utc::now().to_rfc3339();
    let id = chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64;
    
    let msg = ChatMessage { id: Some(id as i64), role, content, timestamp };
    let json = serde_json::to_string(&msg).map_err(|e| e.to_string())?;

    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(CHAT_TABLE).map_err(|e| e.to_string())?;
        table.insert(id, json.as_str()).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
async fn get_chat_history(app: tauri::AppHandle) -> Result<Vec<ChatMessage>, String> {
    let state = app.state::<AppState>();
    let db = state.db.db();
    
    let read_txn = db.begin_read().map_err(|e| e.to_string())?;
    let table = read_txn.open_table(CHAT_TABLE).map_err(|e| e.to_string())?;
    
    let mut messages: Vec<ChatMessage> = Vec::new();
    for item in table.iter().map_err(|e| e.to_string())? {
        if let Ok((_id, json_val)) = item {
            if let Ok(msg) = serde_json::from_str(json_val.value()) {
                messages.push(msg);
            }
        }
    }
    
    messages.sort_by(|a, b| b.timestamp.cmp(&a.timestamp));
    Ok(messages.into_iter().take(50).collect())
}

#[tauri::command]
async fn clear_chat_history(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let db = state.db.db();
    
    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(CHAT_TABLE).map_err(|e| e.to_string())?;
        let keys: Vec<u64> = table.iter().map_err(|e| e.to_string())?.filter_map(Result::ok).map(|i| i.0.value()).collect();
        for key in keys {
            table.remove(key).map_err(|e| e.to_string())?;
        }
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn get_settings(app: tauri::AppHandle) -> Result<UserSettings, String> {
    let state = app.state::<AppState>();
    let db = state.db.db();
    
    let read_txn = db.begin_read().map_err(|e| e.to_string())?;
    let table = read_txn.open_table(SETTINGS_TABLE).map_err(|e| e.to_string())?;
    
    if let Ok(Some(json_val)) = table.get(1) {
        if let Ok(settings) = serde_json::from_str(json_val.value()) {
            return Ok(settings);
        }
    }
    
    Ok(UserSettings {
        id: None,
        theme: "dark".to_string(),
        voice_enabled: true,
        ai_mode: "local".to_string(),
    })
}

#[tauri::command]
async fn update_settings(settings: UserSettings, app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<AppState>();
    let db = state.db.db();
    
    let json = serde_json::to_string(&settings).map_err(|e| e.to_string())?;
    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(SETTINGS_TABLE).map_err(|e| e.to_string())?;
        table.insert(1, json.as_str()).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    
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
    let db = state.db.db();
    
    let action_json = json!({"type": action_type, "data": action_data}).to_string();
    let write_txn = db.begin_write().map_err(|e| e.to_string())?;
    {
        let mut table = write_txn.open_table(LEARNED_TABLE).map_err(|e| e.to_string())?;
        table.insert(command.to_lowercase().as_str(), action_json.as_str()).map_err(|e| e.to_string())?;
    }
    write_txn.commit().map_err(|e| e.to_string())?;
    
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

// Python AI Bridge Commands
#[tauri::command]
async fn python_generate_code(description: String, language: String, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let bridge = &state.python_bridge;
    
    // Try to ensure Python service is running
    if !bridge.health_check().await {
        let _ = bridge.start_service();
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
    
    match bridge.generate_code(&description, &language).await {
        Ok(response) => {
            if response.success {
                Ok(response.response)
            } else {
                Err(response.error.unwrap_or("Unknown error".to_string()))
            }
        }
        Err(e) => Err(e)
    }
}

#[tauri::command]
async fn python_compose_message(recipient: String, topic: String, tone: String, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let bridge = &state.python_bridge;
    
    // Try to ensure Python service is running
    if !bridge.health_check().await {
        let _ = bridge.start_service();
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
    
    match bridge.compose_message(&recipient, &topic, &tone).await {
        Ok(response) => {
            if response.success {
                Ok(response.response)
            } else {
                Err(response.error.unwrap_or("Unknown error".to_string()))
            }
        }
        Err(e) => Err(e)
    }
}

#[tauri::command]
async fn python_think(prompt: String, task_type: String, context: String, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let bridge = &state.python_bridge;
    
    // Try to ensure Python service is running
    if !bridge.health_check().await {
        let _ = bridge.start_service();
        tokio::time::sleep(std::time::Duration::from_secs(2)).await;
    }
    
    match bridge.think(&prompt, &task_type, &context).await {
        Ok(response) => {
            if response.success {
                Ok(response.response)
            } else {
                Err(response.error.unwrap_or("Unknown error".to_string()))
            }
        }
        Err(e) => Err(e)
    }
}

#[tauri::command]
async fn start_python_ai_service(app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let bridge = &state.python_bridge;
    
    match bridge.start_service() {
        Ok(_) => Ok("Python AI Service started".to_string()),
        Err(e) => Err(e)
    }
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
async fn chat_with_ai(message: String, context: Option<String>, app: tauri::AppHandle) -> Result<String, String> {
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

    let mut context_val = context;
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
            
            match intent {
                Intent::Chat(response_text) => {
                    let tts = state.tts_engine.lock().await;
                    let _ = tts.speak(&response_text).await;
                    return Ok(response_text);
                }
                Intent::ActivateWorkMode => {
                    if let Some(agent_win) = app.get_webview_window("agent") {
                        let _ = agent_win.show();
                        let _ = agent_win.set_focus();
                        let response = "Режим работы активирован. Слушаю ваши команды.".to_string();
                        let tts = state.tts_engine.lock().await;
                        let _ = tts.speak(&response).await;
                        return Ok(response);
                    }
                }
                Intent::Academic(query) => {
                    let _ = app.emit("agent-log", json!({"type": "info", "message": "🧠 Analyzing Query (Fast Neural Path)..."}));
                    let client = reqwest::Client::new();
                    let response = client.post("http://127.0.0.1:8765/think")
                        .json(&json!({ "prompt": query }))
                        .send()
                        .await;

                    if let Ok(resp) = response {
                        if let Ok(data) = resp.json::<serde_json::Value>().await {
                            let ai_response = data["response"].as_str().unwrap_or("").to_string();
                            if !ai_response.is_empty() {
                                let _ = app.emit("agent-log", json!({"type": "success", "message": "Instant Intelligence Activated."}));
                                let tts = state.tts_engine.lock().await;
                                let _ = tts.speak(&ai_response).await;
                                return Ok(ai_response);
                            }
                        }
                    }
                }
                Intent::GenerateImage(prompt) => {
                    let _ = app.emit("agent-log", json!({"type": "info", "message": "🎨 Visual Cortex: Instant Generation..."}));
                    let client = reqwest::Client::new();
                    let response = client.post("http://127.0.0.1:8765/think")
                        .json(&json!({ "prompt": prompt }))
                        .send()
                        .await;

                    if let Ok(resp) = response {
                        if let Ok(data) = resp.json::<serde_json::Value>().await {
                            let ai_response = data["response"].as_str().unwrap_or("").to_string();
                            let image_url = data["url"].as_str().unwrap_or("").to_string();
                            
                            if !image_url.is_empty() {
                                let _ = app.emit("agent-log", json!({"type": "success", "message": "Image Generated Successfully."}));
                                let tts = state.tts_engine.lock().await;
                                let _ = tts.speak(&ai_response).await;
                                
                                // Format for frontend to detect image
                                return Ok(json!({
                                    "response": ai_response,
                                    "image_url": image_url
                                }).to_string());
                            }
                        }
                    }
                }
                Intent::Agent(cmd) => {
                    if let Some(agent_win) = app.get_webview_window("agent") {
                        let _ = agent_win.show();
                        let _ = agent_win.set_focus();
                    }
                    let _ = app.emit("agent-log", json!({"type": "info", "message": format!("🚀 Starting Autonomous Task: {}", cmd)}));
                    let agent = state.agent_core.lock().await;
                    agent.start_task(&app, cmd.clone()).await;
                    return Ok("Задача завершена.".to_string());
                }
                Intent::Unknown => {
                    // LLM Fallback (will continue to loop)
                }
                _ => {
                    if let Some((cmd, target)) = intent_to_command(&intent) {
                        if cmd == "transform" {
                            let _ = app.emit("set_persona_form", target.clone());
                            let response = if target == "human" { "Трансформация в человека." } else { "Возвращаюсь в космическую форму." };
                            let tts = state.tts_engine.lock().await;
                            let _ = tts.speak(response).await;
                            return Ok(response.to_string());
                        }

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
        }

        let current_msg = if steps_count == 1 && !inner_message.is_empty() { &inner_message } else { &message };

        let ai_response = {
            let mut local_ai = state.local_ai.lock().await;
            local_ai.ask(&app, current_msg, context_val.as_deref()).await?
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

                    context_val = Some(format!("Action 'get_dom' executed. Visible UI:\n{}", truncated_json));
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
                context_val = Some(format!("Web Search Results for {}: {}", query, snippet));
                        continue;
                    }
                }
                context_val = Some(format!("Could not find info for {}", query));
                continue;
            },
            "programming" | "lab_work" | "social_auto" => {
                // Future autonomous logic placeholders
                // For now, we continue steps so AI can reason with DOM
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Starting autonomous task: {}", action)}));
                continue;
            },
            "wait" => {
                if let Ok(ms) = target.parse::<u64>() {
                    tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
                }
            },
            "analyze_image" => {
                let _ = app.emit("agent-log", json!({"type": "info", "message": "🔭 Visual Cortex: Analyzing image..."}));
                let client = reqwest::Client::new();
                
                // Read image file as bytes
                if let Ok(image_bytes) = std::fs::read(&target) {
                    let form = reqwest::multipart::Form::new()
                        .part("image", reqwest::multipart::Part::bytes(image_bytes).file_name("image.png"));

                    let response = client.post("http://127.0.0.1:11435/vision/analyze")
                        .multipart(form)
                        .send()
                        .await;

                    match response {
                        Ok(resp) => {
                            if let Ok(data) = resp.json::<serde_json::Value>().await {
                                let analysis = data["analysis"].as_str().unwrap_or("No analysis result.").to_string();
                                let confidence = data["confidence"].as_f64().unwrap_or(0.0);
                                
                                let log_msg = format!("Vision Result: {} (Conf: {:.2})", analysis, confidence);
                                let _ = app.emit("agent-log", json!({"type": "success", "message": log_msg}));
                                
                                // Feed result back into the loop as inner_message to continue task
                                inner_message = format!("I analyzed the image. Result: {}. Continue the task.", analysis);
                            }
                        }
                        Err(_) => {
                            let _ = app.emit("agent-log", json!({"type": "error", "message": "Vision Cortex is not responding."}));
                        }
                    }
                } else {
                    let _ = app.emit("agent-log", json!({"type": "error", "message": format!("File not found or inaccessible: {}", target)}));
                }
            },
            "type" => {
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Typing: {}", target)}));
                crate::input_simulation::InputSimulator::type_text(&target);
                // Maybe press enter if target ends with newline? 
                // For now, let's assume specific "press_enter" action or just separate typing.
                // Or better, check if the previous thought implied sending.
                // But the user prompt example had explicit "Click Send" step or "Enter".
                // Let's add a rule: if text contains "\n", press enter? No, explicit is better.
                context_val = Some(format!("Typed text: '{}'", target));
                continue;
            },
            "press_key" => {
                 if target.to_lowercase() == "enter" {
                     crate::input_simulation::InputSimulator::press_enter();
                     context_val = Some("Pressed Enter".to_string());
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
                        context_val = Some(format!("Clicked on element '{}'", target));
                    }
                    Err(e) => {
                         let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Click failed: {}", e)}));
                         context_val = Some(format!("Failed to click '{}': {}", target, e));
                    }
                }
                continue;
            },
            "python_expert" => {
                let _ = app.emit("agent-log", json!({"type": "info", "message": format!("🧠 Consulting Python Neural Brain: {}", target)}));
                let client = reqwest::Client::new();
                let response = client.post("http://127.0.0.1:8765/think")
                    .json(&json!({ "prompt": target }))
                    .send()
                    .await;

                if let Ok(resp) = response {
                    if let Ok(data) = resp.json::<serde_json::Value>().await {
                        let result = data["response"].as_str().unwrap_or("No result").to_string();
                        let logs = format!("Python Result: {}", result);
                        let _ = app.emit("agent-log", json!({"type": "success", "message": logs}));
                        context_val = Some(format!("Neural Analysis Result: {}. Base your final answer on this.", result));
                        continue;
                    }
                }
                context_val = Some("Python Neural Brain did not respond.".to_string());
                continue;
            },
            _ => {
                match command_executor::execute(&action, &target).await {
                    Ok(msg) => {
                        context_val = Some(format!("Action executed: {}. Info: {}", action, msg));
                        continue;
                    }
                    Err(e) => {
                        context_val = Some(format!("Action failed: {}. Error: {}", action, e));
                        continue;
                    }
                }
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
async fn execute_agent_command(command: String, app: tauri::AppHandle) -> Result<String, String> {
    let state = app.state::<AppState>();
    let agent = state.agent_core.clone();
    let agent_lock = agent.lock().await;
    
    // Start the autonomous task loop
    agent_lock.start_task(&app, command).await;
    
    Ok("Task Dispatch Initialized.".to_string())
}


#[tauri::command]
async fn update_persona(skin: String, app_handle: tauri::AppHandle) -> Result<(), String> {
    let state = app_handle.state::<AppState>();
    let db = state.db.db();
    
    // Get current settings or default
    let mut settings = match get_settings(app_handle.clone()).await {
        Ok(s) => s,
        Err(_) => UserSettings { id: None, theme: skin.clone(), voice_enabled: true, ai_mode: "local".to_string() }
    };
    
    settings.theme = skin;
    update_settings(settings, app_handle).await
}

#[tauri::command]
async fn get_process_dom() -> Result<process_dom::SystemSnapshot, String> {
    process_dom::get_system_snapshot()
}

#[tauri::command]
async fn kill_process_command(pid: u32) -> Result<String, String> {
    system_commands::kill_process(pid)
}

#[tauri::command]
async fn suspend_process_command(pid: u32) -> Result<String, String> {
    system_commands::suspend_process(pid)
}

#[tauri::command]
async fn resume_process_command(pid: u32) -> Result<String, String> {
    system_commands::resume_process(pid)
}

#[tauri::command]
async fn restart_as_admin_command() -> Result<(), String> {
    system_commands::restart_as_admin().map(|_| ())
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
async fn take_screenshot() -> Result<String, String> {
    use screenshots::Screen;
    use base64::{Engine as _, engine::general_purpose};

    let screens = Screen::all().map_err(|e| e.to_string())?;
    if let Some(screen) = screens.first() {
        let image = screen.capture().map_err(|e| e.to_string())?;
        let mut buffer = std::io::Cursor::new(Vec::new());
        image.write_to(&mut buffer, screenshots::image::ImageFormat::Png).map_err(|e| e.to_string())?;
        let base64_image = general_purpose::STANDARD.encode(buffer.into_inner());
        Ok(format!("data:image/png;base64,{}", base64_image))
    } else {
        Err("No screens found".to_string())
    }
}

#[tauri::command]
async fn set_fullscreen(window: tauri::Window, fullscreen: bool) -> Result<(), String> {
    window.set_fullscreen(fullscreen).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn get_screen_resolution(window: tauri::Window) -> Result<(u32, u32), String> {
    if let Some(monitor) = window.current_monitor().map_err(|e| e.to_string())? {
        let size = monitor.size();
        Ok((size.width, size.height))
    } else {
        Ok((1920, 1080)) // Fallback
    }
}

#[tauri::command]
async fn set_window_visibility(window: tauri::Window, visible: bool) -> Result<(), String> {
    if visible {
        window.set_decorations(true).map_err(|e| e.to_string())?;
        window.set_always_on_top(false).map_err(|e| e.to_string())?;
        window.set_ignore_cursor_events(false).map_err(|e| e.to_string())?;
    } else {
        // Phantom Mode: Window is visible but transparent and click-through
        window.set_decorations(false).map_err(|e| e.to_string())?;
        window.set_always_on_top(true).map_err(|e| e.to_string())?;
        window.set_ignore_cursor_events(true).map_err(|e| e.to_string())?;
    }
    Ok(())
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
            let app_data_dir = app_handle.path().app_data_dir().expect("Failed to get app data dir");
            std::fs::create_dir_all(&app_data_dir).expect("Failed to create app data directory");
            
            let monarch_db = std::sync::Arc::new(db_util::MonarchDB::new(app_data_dir.join("monarch_v2.redb")));

            let app_handle_clone = app_handle.clone();
            let monarch_db_clone = monarch_db.clone();
            
            // DISK MIGRATION: Prioritize D: drive per user request
            let custom_data_dir = std::path::PathBuf::from("D:/Projects/Monarch-AI/data");
            if !custom_data_dir.exists() {
                let _ = std::fs::create_dir_all(&custom_data_dir);
            }
            
            let (ai_manager, local_ai) = tauri::async_runtime::block_on(async move {
                let ai_manager = AiManager::new(&app_handle_clone, monarch_db_clone).await;
                let db_path = if custom_data_dir.exists() {
                    custom_data_dir.join("monarch_v2.redb")
                } else {
                    app_handle_clone.path().app_data_dir().unwrap_or_else(|_| {
                        std::env::current_dir().unwrap_or_default()
                    }).join("monarch_v2.redb")
                };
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
            let memory_system = std::sync::Arc::new(memory::MemorySystem::new(monarch_db.db()));
            let python_bridge = std::sync::Arc::new(python_bridge::PythonBridge::new());
            let agent_core = std::sync::Arc::new(tokio::sync::Mutex::new(agent_core::AgentCore::new(local_ai.clone(), memory_system, python_bridge.clone())));

            let _app_handle_clone = app_handle.clone();
            
            app.manage(AppState {
                ai_manager: tokio::sync::Mutex::new(ai_manager),
                tts_engine: tokio::sync::Mutex::new(tts_engine),
                local_ai: local_ai, 
                learning_engine: tokio::sync::Mutex::new(learning_engine),
                pending_learning: tokio::sync::Mutex::new(None),
                is_speaking: tokio::sync::Mutex::new(false),
                agent_core: agent_core,
                db: monarch_db,
                python_bridge: python_bridge,
            });

            // Auto-load models in background with retry logic and Process Manager
            let app_handle_bg = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                // First, ensure Ollama is running
                if let Err(e) = process_manager::ProcessManager::ensure_ollama_running() {
                     eprintln!("❌ Process Manager Error: {}", e);
                }
                
                let state = app_handle_bg.state::<AppState>();
                if let Err(e) = state.python_bridge.start_service() {
                    eprintln!("⚠️ Failed to start Python AI Service: {}", e);
                }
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

            // System Tray Setup
            let quit_i = MenuItem::with_id(app, "quit", "Quit Monarch AI", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&quit_i])?;
            
            let icon_bytes = include_bytes!("../icons/32x32.png");
            let icon = Image::from_bytes(icon_bytes).expect("Failed to load tray icon");

            let app_handle = app.handle().clone();
            TrayIconBuilder::new()
                .menu(&menu)
                .icon(icon)
                .on_menu_event(move |_app, event| {
                    if event.id.as_ref() == "quit" {
                        // Cleanup Logic
                        let _ = std::process::Command::new("taskkill")
                            .args(&["/F", "/IM", "python.exe", "/T"])
                            .output(); // Force kill python sidecars
                        
                        // Reset Cursor (Sync call via new runtime or block? raw unsafe is faster here)
                        // Actually we can just call the function if we import it, but it's async tauri command.
                        // We will rely on taskkill for external processes.
                        // For cursor, we should try to reset it.
                        // Since we are exiting, Windows restores cursor usually?
                        // If not, we can execute:
                        // system_cursor::reset_system_cursor(); // But it is async.
                        // We will force exit.
                        app_handle.exit(0);
                    }
                })
                .build(app)?;
                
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
            execute_agent_command, set_window_visibility, get_screen_resolution, set_fullscreen, take_screenshot,
            kill_process_command, suspend_process_command, resume_process_command,
            oracle::save_knowledge, oracle::atlas_query_knowledge_final, oracle::delete_knowledge, oracle::update_knowledge, update_persona,
            python_generate_code, python_compose_message, python_think, start_python_ai_service,
            mouse_control::mouse_move, mouse_control::mouse_click, mouse_control::mouse_down, mouse_control::mouse_up, mouse_control::window_switch, mouse_control::mouse_scroll,
            system_cursor::set_system_cursor, system_cursor::reset_system_cursor
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
