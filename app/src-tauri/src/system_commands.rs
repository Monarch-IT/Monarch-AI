use std::fs;
use std::path::Path;
use std::process::Command as StdCommand;

// File Management Commands
pub fn create_file(path: &str) -> Result<String, String> {
    fs::File::create(path).map_err(|e| format!("Failed to create file: {}", e))?;
    Ok(format!("Файл создан: {}", path))
}

pub fn delete_file(path: &str) -> Result<String, String> {
    fs::remove_file(path).map_err(|e| format!("Failed to delete file: {}", e))?;
    Ok(format!("Файл удалён: {}", path))
}

pub fn open_file(path: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("cmd")
            .args(&["/C", "start", "", path])
            .spawn()
            .map_err(|e| format!("Failed to open file: {}", e))?;
    }

    Ok(format!("Открываю файл: {}", path))
}

// Volume Control
pub fn set_volume(level: u32) -> Result<String, String> {
    if level > 100 {
        return Err("Volume must be 0-100".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let script = format!(
            "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]174); Start-Sleep -Milliseconds 50; $obj.SendKeys([char]175); for($i=0;$i-lt{};$i++){{$obj.SendKeys([char]175);Start-Sleep -Milliseconds 10}}",
            level
        );

        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .output()
            .map_err(|e| format!("Failed to set volume: {}", e))?;
    }

    Ok(format!("Громкость установлена на {}%", level))
}

pub fn mute_volume() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]173)",
            ])
            .output()
            .map_err(|e| format!("Failed to mute: {}", e))?;
    }

    Ok("Звук отключён".to_string())
}

// Screen Management
pub fn switch_virtual_desktop(direction: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let keys = match direction {
            "left" => "^#{Left}",
            "right" => "^#{Right}",
            _ => return Err("Invalid direction".to_string()),
        };

        StdCommand::new("powershell")
            .args(&[
                "-Command",
                &format!(
                    "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys('{}')",
                    keys
                ),
            ])
            .output()
            .map_err(|e| format!("Failed to switch desktop: {}", e))?;
    }

    Ok(format!("Переключаю рабочий стол: {}", direction))
}

// App Scanning
pub fn scan_installed_apps() -> Result<Vec<String>, String> {
    let mut apps = Vec::new();

    #[cfg(target_os = "windows")]
    {
        // Scan Program Files
        let program_files = vec!["C:\\Program Files", "C:\\Program Files (x86)"];

        for dir in program_files {
            if let Ok(entries) = fs::read_dir(dir) {
                for entry in entries.flatten() {
                    if let Ok(file_type) = entry.file_type() {
                        if file_type.is_dir() {
                            if let Some(name) = entry.file_name().to_str() {
                                apps.push(name.to_string());
                            }
                        }
                    }
                }
            }
        }

        // Scan Start Menu
        let start_menu_paths = vec![
            format!(
                "{}\\Microsoft\\Windows\\Start Menu\\Programs",
                std::env::var("APPDATA").unwrap_or_default()
            ),
            "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs".to_string(),
        ];

        for dir in start_menu_paths {
            if let Ok(entries) = fs::read_dir(&dir) {
                for entry in entries.flatten() {
                    if let Some(name) = entry.file_name().to_str() {
                        if name.ends_with(".lnk") {
                            apps.push(name.replace(".lnk", ""));
                        }
                    }
                }
            }
        }
    }

    apps.sort();
    apps.dedup();
    Ok(apps)
}

pub fn launch_app(app_name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        // Try to launch via start command
        StdCommand::new("cmd")
            .args(&["/C", "start", "", app_name])
            .spawn()
            .map_err(|e| format!("Failed to launch app: {}", e))?;
    }

    Ok(format!("Запускаю приложение: {}", app_name))
}

// Web Services
pub fn open_website(url: &str) -> Result<String, String> {
    let full_url = if url.starts_with("http://") || url.starts_with("https://") {
        url.to_string()
    } else {
        format!("https://{}", url)
    };

    #[cfg(target_os = "windows")]
    {
        StdCommand::new("cmd")
            .args(&["/C", "start", "", &full_url])
            .spawn()
            .map_err(|e| format!("Failed to open website: {}", e))?;
    }

    Ok(format!("Открываю сайт: {}", full_url))
}
