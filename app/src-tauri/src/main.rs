#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai_core;
mod automation;
mod commands;
mod gemini;
mod audio;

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
    audio_recorder: Mutex<Option<audio::AudioRecorder>>,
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
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn system_speak(text: String, voice: Option<String>) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let escaped_text = text.replace("'", "''");
        let voice_selection = if let Some(v) = voice {
            format!("$s.SelectVoice('{}');", v)
        } else {
            String::new()
        };
        
        let ps_command = format!(
            "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; {} $s.Speak('{}')",
            voice_selection,
            escaped_text
        );
        
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        
        Command::new("powershell")
            .args(&["-WindowStyle", "Hidden", "-Command", &ps_command])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| e.to_string())?;
    }
    
    #[cfg(target_os = "macos")]
    {
        let mut cmd = Command::new("say");
        cmd.arg(&text);
        if let Some(v) = voice {
            cmd.arg("-v").arg(v);
        }
        cmd.output().map_err(|e| e.to_string())?;
    }
    
    Ok("Success".to_string())
}

#[tauri::command]
fn get_voices() -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        
        let output = Command::new("powershell")
            .args(&["-WindowStyle", "Hidden", "-Command", "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }"])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| e.to_string())?;
            
        let stdout = String::from_utf8(output.stdout).map_err(|e| e.to_string())?;
        let voices: Vec<String> = stdout.lines().map(|s| s.trim().to_string()).filter(|s| !s.is_empty()).collect();
        Ok(voices)
    }
    
    #[cfg(target_os = "macos")]
    {
        Ok(vec!["Default".to_string()]) // Simplified for macOS
    }
    
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    {
        Ok(vec![])
    }
}

#[tauri::command]
fn system_notify(title: String, body: String) -> Result<String, String> {
    println!("Notification: {} - {}", title, body);
    Ok("Success".to_string())
}

#[tauri::command]
fn save_chat_message(app_handle: tauri::AppHandle, role: String, content: String) -> Result<(), String> {
    let app_dir = app_handle.path().app_data_dir().unwrap();
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO chat_history (role, content, timestamp) VALUES (?1, ?2, datetime('now'))",
        [&role, &content],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_chat_history(app_handle: tauri::AppHandle) -> Result<Vec<ChatMessage>, String> {
    let app_dir = app_handle.path().app_data_dir().unwrap();
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    let mut stmt = conn.prepare("SELECT id, role, content, timestamp FROM chat_history ORDER BY timestamp ASC").map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |row| {
        Ok(ChatMessage {
            id: row.get(0)?,
            role: row.get(1)?,
            content: row.get(2)?,
            timestamp: row.get(3)?,
        })
    }).map_err(|e| e.to_string())?;
    let mut history = Vec::new();
    for row in rows {
        history.push(row.map_err(|e| e.to_string())?);
    }
    Ok(history)
}

#[tauri::command]
fn clear_chat_history(app_handle: tauri::AppHandle) -> Result<(), String> {
    let app_dir = app_handle.path().app_data_dir().unwrap();
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM chat_history", []).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_settings(app_handle: tauri::AppHandle) -> Result<UserSettings, String> {
    let app_dir = app_handle.path().app_data_dir().unwrap();
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    let settings = conn.query_row(
        "SELECT id, theme, voice_enabled, ai_mode FROM user_settings LIMIT 1",
        [],
        |row| {
            Ok(UserSettings {
                id: row.get(0)?,
                theme: row.get(1)?,
                voice_enabled: row.get::<_, i32>(2)? != 0,
                ai_mode: row.get(3)?,
            })
        },
    ).map_err(|e| e.to_string())?;
    Ok(settings)
}

#[tauri::command]
fn update_settings(app_handle: tauri::AppHandle, theme: String, voice_enabled: bool, ai_mode: String) -> Result<(), String> {
    let app_dir = app_handle.path().app_data_dir().unwrap();
    let db_path = app_dir.join("monarch.db");
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE user_settings SET theme = ?1, voice_enabled = ?2, ai_mode = ?3 WHERE id = (SELECT id FROM user_settings LIMIT 1)",
        [&theme, if voice_enabled { "1" } else { "0" }, &ai_mode],
    ).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn process_voice_command(
    input: String,
    state: tauri::State<'_, AppState>,
    app_handle: tauri::AppHandle,
) -> Result<AiResponse, String> {
    println!("🎤 Voice Command: {}", input);
    
    // Process via AI Core (handles everything: caching, detection, etc.)
    let ai_manager = state.ai_manager.lock().await;
    let response = ai_manager.process_input(input.clone()).await;

    // Execute Action if present
    if let Some(action) = &response.action {
        let success = match action.type_.as_str() {
            "open_url" => {
                let _ = commands::open_url(&action.data);
                true
            },
            "shell_exec" => {
                let _ = commands::execute_system_command(&action.data);
                true
            },
            "open_app" => Automation::open_app(&action.data).is_ok(),
            "propose_learning" => false,
            _ => false
        };
        
        // Auto-learn successful commands
        if success {
            ai_manager.learn_command(input.clone(), action.type_.clone(), action.data.clone());
        }
    }

    // Async TTS (don't wait)
    let text = response.text.clone();
    tokio::spawn(async move { let _ = system_speak(text, None); });

    // Async history save (don't wait)
    let inp = input.clone();
    let resp = response.text.clone();
    let handle = app_handle.clone();
    tokio::spawn(async move {
        let _ = save_chat_message(handle.clone(), "user".to_string(), inp);
        let _ = save_chat_message(handle, "ai".to_string(), resp);
    });

    Ok(response)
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

#[tauri::command]
async fn start_voice_listening(state: tauri::State<'_, AppState>) -> Result<(), String> {
    // Stub for now, as frontend handles listening mostly
    Ok(())
}

#[tauri::command]
async fn start_recording(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let mut recorder_lock = state.audio_recorder.lock().await;
    
    let mut recorder = audio::AudioRecorder::new();
    recorder.start_recording()?;
    
    *recorder_lock = Some(recorder);
    
    Ok(())
}

#[tauri::command]
async fn stop_recording_and_transcribe(
    state: tauri::State<'_, AppState>
) -> Result<String, String> {
    let mut recorder_lock = state.audio_recorder.lock().await;
    
    let recorder = recorder_lock.take().ok_or("No active recording")?;
    
    // Save to temp file
    let temp_path = std::env::temp_dir().join("monarch_recording.wav");
    let temp_path_str = temp_path.to_str().ok_or("Invalid path")?;
    
    drop(recorder_lock); // Release lock before stopping
    
    let mut rec = recorder;
    rec.stop_recording(temp_path_str)?;
    
    // Send to server for transcription
    let client = reqwest::Client::new();
    
    // Read file into bytes
    let audio_bytes = std::fs::read(&temp_path).map_err(|e| e.to_string())?;
    
    let part = reqwest::multipart::Part::bytes(audio_bytes)
        .file_name("recording.wav")
        .mime_str("audio/wav")
        .map_err(|e| e.to_string())?;
    
    let form = reqwest::multipart::Form::new()
        .part("audio", part);
    
    let response = client
        .post("http://localhost:3000/api/stt")
        .multipart(form)
        .send()
        .await
        .map_err(|e| format!("Server error: {}", e))?;
    
    if !response.status().is_success() {
        return Err(format!("Server returned error: {}", response.status()));
    }
    
    let result: serde_json::Value = response.json().await.map_err(|e| e.to_string())?;
    let text = result["text"].as_str().ok_or("No text in response")?.to_string();
    
    // Clean up temp file
    let _ = std::fs::remove_file(temp_path);
    
    Ok(text)
}

#[tauri::command]
async fn chat_with_ai(message: String, context: Option<String>) -> Result<String, String> {
    // 1. Ask Gemini with context
    let ai_response = gemini::ask_gemini(&message, context.as_deref()).await?;

    // 2. Speak the response (async)
    let response_text = ai_response.response.clone();
    tokio::spawn(async move {
        let _ = system_speak(response_text, None);
    });

    // 3. Execute command if present
    if ai_response.r#type == "action" {
        if let (Some(cmd), Some(target)) = (ai_response.command, ai_response.target) {
            gemini::execute_smart_command(&cmd, &target)?;
        }
    }

    // 4. Return text to frontend
    Ok(ai_response.response)
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            let app_handle = app.handle();
            
            // Initialize Database
            let _ = init_database(&app_handle);

            // Initialize AI Manager (Async)
            tauri::async_runtime::block_on(async {
                let ai_manager = AiManager::new(&app_handle).await;
                app.manage(AppState {
                    ai_manager: tokio::sync::Mutex::new(ai_manager),
                    audio_recorder: tokio::sync::Mutex::new(None),
                });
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
            process_voice_command,
            learn_command,
            start_voice_listening,
            chat_with_ai,
            start_recording,
            stop_recording_and_transcribe,
            open_url,
            execute_system_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
