use std::collections::HashMap;
use std::os::windows::process::CommandExt;
use std::process::Command;

pub struct Automation;

impl Automation {
    pub fn open_app(app_name: &str) -> Result<String, String> {
        let app_map = Self::get_app_map();
        let normalized_name = app_name.to_lowercase();

        // 1. Check hardcoded map
        if let Some(command) = app_map.get(normalized_name.as_str()) {
            #[cfg(target_os = "windows")]
            {
                let output = Command::new("cmd")
                    .args(&["/C", "start", "", command])
                    .creation_flags(0x08000000)
                    .output()
                    .map_err(|e| e.to_string())?;

                if output.status.success() {
                    return Ok(format!("Opened {}", app_name));
                }
            }
        }

        // 2. Fallback to smart search (Start Menu)
        // We need to call system_commands::launch_app but it's in another module.
        // Since we are in the same crate, we can use crate::system_commands
        crate::system_commands::launch_app(app_name)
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
        m.insert("хром", "chrome");
        m.insert("браузер", "chrome");
        m.insert("ютуб", "https://youtube.com");
        m.insert("гугл", "https://google.com");
        m.insert("гмейл", "https://gmail.com");
        m.insert("поиск", "https://google.com");
        m.insert("почта", "https://gmail.com");

        m
    }

    pub fn open_app_and_wait(app_name: &str, window_title: &str) -> Result<String, String> {
        Self::open_app(app_name)?;
        
        // Wait up to 10 seconds for the window to appear
        for _ in 0..20 {
            std::thread::sleep(std::time::Duration::from_millis(500));
            #[cfg(target_os = "windows")]
            {
                let automation = uiautomation::UIAutomation::new().map_err(|e| e.to_string())?;
                let root = automation.get_root_element().map_err(|e| e.to_string())?;
                let matcher = automation.create_matcher().contains_name(window_title).depth(1);
                if let Ok(_) = matcher.find_first(&root) {
                    return Ok(format!("Приложение {} открыто, окно {} готово.", app_name, window_title));
                }
            }
        }
        
        Err(format!("Таймаут ожидания окна '{}'", window_title))
    }
}
