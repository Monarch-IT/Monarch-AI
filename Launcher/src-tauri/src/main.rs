#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::PathBuf;
use std::process::Command;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_shell::ShellExt;

/// Get the installation directory for Monarch AI versions
fn get_install_dir(app_handle: &AppHandle) -> Result<PathBuf, String> {
    let app_data = app_handle
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?;
    Ok(app_data.join("versions"))
}

/// Check if a version is installed
#[tauri::command]
async fn check_installed(id: String, app_handle: AppHandle) -> Result<bool, String> {
    let install_dir = get_install_dir(&app_handle)?;
    let version_dir = install_dir.join(&id);
    let exe_name = if id == "v2" { "monarch-ai.exe" } else { "monarch-ai-v1.exe" };
    let exe_path = version_dir.join(exe_name);
    
    Ok(exe_path.exists())
}

/// Get all installed versions
#[tauri::command]
async fn get_installed_versions(app_handle: AppHandle) -> Result<Vec<String>, String> {
    let install_dir = get_install_dir(&app_handle)?;
    let mut installed = Vec::new();
    
    for version_id in ["v1", "v2"] {
        let version_dir = install_dir.join(version_id);
        let exe_name = if version_id == "v2" { "monarch-ai.exe" } else { "monarch-ai-v1.exe" };
        if version_dir.join(exe_name).exists() {
            installed.push(version_id.to_string());
        }
    }
    
    Ok(installed)
}

/// Install a version by copying from resources
#[tauri::command]
async fn install_version(id: String, app_handle: AppHandle) -> Result<(), String> {
    let install_dir = get_install_dir(&app_handle)?;
    let version_dir = install_dir.join(&id);
    
    // Create version directory
    fs::create_dir_all(&version_dir).map_err(|e| format!("Failed to create directory: {}", e))?;
    
    // Get resource directory
    let resource_dir = app_handle
        .path()
        .resource_dir()
        .map_err(|e| format!("Resource dir error: {}", e))?;
    
    // Emit progress: Starting
    let _ = app_handle.emit("install-progress", serde_json::json!({
        "version": id,
        "progress": 5,
        "status": "Подготовка файлов..."
    }));
    
    // Define files to copy based on version
    let exe_name = if id == "v2" { "monarch-ai.exe" } else { "monarch-ai-v1.exe" };
    
    // Copy main executable
    let src_exe = resource_dir.join(exe_name);
    let dst_exe = version_dir.join(exe_name);
    
    if src_exe.exists() {
        let _ = app_handle.emit("install-progress", serde_json::json!({
            "version": id,
            "progress": 20,
            "status": "Копирование приложения..."
        }));
        
        fs::copy(&src_exe, &dst_exe).map_err(|e| format!("Failed to copy exe: {}", e))?;
    } else {
        return Err(format!("Source executable not found: {:?}", src_exe));
    }
    
    // Copy Python environment
    let _ = app_handle.emit("install-progress", serde_json::json!({
        "version": id,
        "progress": 40,
        "status": "Установка Python окружения..."
    }));
    
    let python_src = resource_dir.join("python_env");
    let python_dst = version_dir.join("python_env");
    if python_src.exists() {
        copy_dir_recursive(&python_src, &python_dst)?;
    }
    
    // Copy Python scripts
    let _ = app_handle.emit("install-progress", serde_json::json!({
        "version": id,
        "progress": 60,
        "status": "Копирование AI модулей..."
    }));
    
    let scripts_src = resource_dir.join("python");
    let scripts_dst = version_dir.join("resources").join("python");
    if scripts_src.exists() {
        fs::create_dir_all(&scripts_dst).ok();
        copy_dir_recursive(&scripts_src, &scripts_dst)?;
    }
    
    // Copy Vosk model
    let _ = app_handle.emit("install-progress", serde_json::json!({
        "version": id,
        "progress": 80,
        "status": "Установка голосовой модели..."
    }));
    
    let model_src = resource_dir.join("model");
    let model_dst = version_dir.join("resources").join("model");
    if model_src.exists() {
        fs::create_dir_all(&model_dst).ok();
        copy_dir_recursive(&model_src, &model_dst)?;
    }
    
    // Copy cursors
    let cursors_src = resource_dir.join("cursors");
    let cursors_dst = version_dir.join("resources").join("cursors");
    if cursors_src.exists() {
        fs::create_dir_all(&cursors_dst).ok();
        copy_dir_recursive(&cursors_src, &cursors_dst)?;
    }
    
    // Complete
    let _ = app_handle.emit("install-progress", serde_json::json!({
        "version": id,
        "progress": 100,
        "status": "Установка завершена!"
    }));
    
    Ok(())
}

/// Recursively copy a directory
fn copy_dir_recursive(src: &PathBuf, dst: &PathBuf) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("Failed to create dir {:?}: {}", dst, e))?;
    
    for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());
        
        if src_path.is_dir() {
            copy_dir_recursive(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path)
                .map_err(|e| format!("Failed to copy {:?} to {:?}: {}", src_path, dst_path, e))?;
        }
    }
    
    Ok(())
}

/// Uninstall a version
#[tauri::command]
async fn uninstall_version(id: String, app_handle: AppHandle) -> Result<(), String> {
    let install_dir = get_install_dir(&app_handle)?;
    let version_dir = install_dir.join(&id);
    
    if version_dir.exists() {
        fs::remove_dir_all(&version_dir)
            .map_err(|e| format!("Failed to remove version: {}", e))?;
    }
    
    Ok(())
}

/// Launch an installed version
#[tauri::command]
async fn launch_version(id: String, app_handle: AppHandle) -> Result<(), String> {
    let target_name = if id == "v2" { "monarch-ai.exe" } else { "monarch-ai-v1.exe" };
    println!("🚀 Launcher: Attempting to launch {} (ID: {})", target_name, id);
    
    // 1. Try installed version first
    let install_dir = get_install_dir(&app_handle)?;
    let version_dir = install_dir.join(&id);
    let installed_exe = version_dir.join(target_name);
    
    if installed_exe.exists() {
        println!("✅ Launching installed version from {:?}", installed_exe);
        
        #[cfg(target_os = "windows")]
        {
            Command::new("cmd")
                .args(&["/C", "start", "", installed_exe.to_str().unwrap_or_default()])
                .current_dir(&version_dir)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
        
        return Ok(());
    }
    
    // 2. Try sidecar (Official Tauri way for bundled binaries)
    if id == "v2" {
        if let Ok(sidecar) = app_handle.shell().sidecar("monarch-ai") {
            if sidecar.spawn().is_ok() {
                println!("✅ Launched via Sidecar");
                return Ok(());
            }
        }
    }

    // 3. Fallback to manual path resolution (for dev/portable)
    let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
    let base_dir = exe_path.parent().ok_or("Could not find executable directory")?;
    
    let possible_paths = vec![
        base_dir.join(target_name),
        base_dir.join("../../../app/src-tauri/target/release").join(target_name),
        base_dir.join("../../app/src-tauri/target/release").join(target_name),
        app_handle.path().resource_dir().unwrap_or_default().join(target_name),
    ];

    for path in &possible_paths {
        if path.exists() {
            println!("✅ Found binary at dev path: {:?}", path);
            
            #[cfg(target_os = "windows")]
            {
                Command::new("cmd")
                    .args(&["/C", "start", "", path.to_str().unwrap_or_default()])
                    .spawn()
                    .map_err(|e| e.to_string())?;
            }
            
            return Ok(());
        }
    }

    let res_dir = app_handle
        .path()
        .resource_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|_| "Unknown".to_string());
    
    Err(format!(
        "Файл '{}' не найден.\nРесурсная папка: {}\nПапка запуска: {}\nУстановочная папка: {:?}",
        target_name, res_dir, base_dir.display(), installed_exe
    ))
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            launch_version,
            install_version,
            uninstall_version,
            check_installed,
            get_installed_versions
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
