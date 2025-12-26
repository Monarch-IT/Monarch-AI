#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::process::Command;
use tauri::Manager;
use tauri_plugin_shell::ShellExt;
use std::path::PathBuf;

#[tauri::command]
async fn launch_version(id: String, _app_handle: tauri::AppHandle) -> Result<(), String> {
    let target_name = if id == "v2" { "monarch-ai.exe" } else { "monarch-ai-v1.exe" };
    println!("🚀 Launcher: Attempting to launch {} (ID: {})", target_name, id);
    
    // 1. Try sidecar (Official Tauri way for bundled binaries)
    if id == "v2" {
        if let Ok(sidecar) = _app_handle.shell().sidecar("monarch-ai") {
            if let Ok(_) = sidecar.spawn() {
                println!("✅ Launched via Sidecar");
                return Ok(());
            }
        }
    }

    // 2. Fallback to manual path resolution (for dev/portable)
    let mut found_path = None;
    let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
    let base_dir = exe_path.parent().ok_or("Could not find executable directory")?;
    
    let possible_paths = vec![
        base_dir.join(target_name),
        base_dir.join("../../../app/src-tauri/target/release").join(target_name),
        base_dir.join("../../app/src-tauri/target/release").join(target_name),
        // Resource dir fallback
        _app_handle.path().resource_dir().unwrap_or_default().join(target_name),
    ];

    for path in possible_paths {
        if path.exists() {
            println!("✅ Found binary at dev path: {:?}", path);
            found_path = Some(path);
            break;
        }
    }

    let final_path = found_path.ok_or_else(|| {
        let res_dir = _app_handle.path().resource_dir().map(|p| p.to_string_lossy().into_owned()).unwrap_or_else(|_| "Unknown".to_string());
        format!("Файл '{}' не найден.\nРесурсная папка: {}\nПапка запуска: {}", target_name, res_dir, base_dir.display())
    })?;

    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(&["/C", "start", "", final_path.to_str().unwrap_or_default()])
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![launch_version])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
