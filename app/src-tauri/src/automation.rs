use std::process::Command;
use std::collections::HashMap;

pub struct Automation;

impl Automation {
    pub fn open_app(app_name: &str) -> Result<String, String> {
        let app_map = Self::get_app_map();
        let normalized_name = app_name.to_lowercase();
        
        if let Some(command) = app_map.get(normalized_name.as_str()) {
            #[cfg(target_os = "windows")]
            {
                let output = Command::new("cmd")
                    .args(&["/C", "start", "", command])
                    .output()
                    .map_err(|e| e.to_string())?;
                    
                if output.status.success() {
                    Ok(format!("Opened {}", app_name))
                } else {
                    Err(format!("Failed to open {}: {:?}", app_name, output.stderr))
                }
            }
            #[cfg(not(target_os = "windows"))]
            {
                Err("Automation only supported on Windows for now".to_string())
            }
        } else {
            Err(format!("Application '{}' not found in registry", app_name))
        }
    }

    fn get_app_map() -> HashMap<&'static str, &'static str> {
        let mut m = HashMap::new();
        // Browsers
        m.insert("chrome", "chrome");
        m.insert("google chrome", "chrome");
        m.insert("firefox", "firefox");
        m.insert("edge", "msedge");
        
        // Office
        m.insert("word", "winword");
        m.insert("excel", "excel");
        m.insert("powerpoint", "powerpnt");
        
        // System
        m.insert("notepad", "notepad");
        m.insert("calculator", "calc");
        m.insert("explorer", "explorer");
        m.insert("cmd", "cmd");
        m.insert("powershell", "powershell");
        m.insert("task manager", "taskmgr");
        m.insert("control panel", "control");
        m.insert("settings", "ms-settings:");
        
        // Apps
        m.insert("spotify", "spotify");
        m.insert("discord", "discord");
        m.insert("telegram", "telegram");
        m.insert("steam", "steam");
        m.insert("vscode", "code");
        m.insert("visual studio code", "code");
        
        // Russian aliases
        m.insert("блокнот", "notepad");
        m.insert("калькулятор", "calc");
        m.insert("проводник", "explorer");
        m.insert("ворд", "winword");
        m.insert("эксель", "excel");
        m.insert("спотифай", "spotify");
        m.insert("дискорд", "discord");
        m.insert("телеграм", "telegram");
        m.insert("стим", "steam");
        m.insert("код", "code");
        m.insert("настройки", "ms-settings:");
        
        m
    }
}
