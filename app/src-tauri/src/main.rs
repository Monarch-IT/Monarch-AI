#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
use std::process::Command;
use rusqlite::{Connection, Result as SqlResult};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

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
        [&theme, &(if voice_enabled { "1" } else { "0" }), &ai_mode],
    ).map_err(|e| e.to_string())?;
    
    Ok("Settings updated".to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Initialize database on startup
            init_database(&app.handle()).expect("Failed to initialize database");
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            system_speak,
            system_notify,
            save_chat_message,
            get_chat_history,
            clear_chat_history,
            get_settings,
            update_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
