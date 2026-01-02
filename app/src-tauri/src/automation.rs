use std::collections::HashMap;
use std::os::windows::process::CommandExt;
use std::process::Command;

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
                    .creation_flags(0x08000000)
                    .output()
                    .map_err(|e| e.to_string())?;

                if output.status.success() {
                    return Ok(format!("Opened {}", app_name));
                }
            }
        }

        crate::system_commands::launch_app(app_name)
    }

    fn get_app_map() -> HashMap<&'static str, &'static str> {
        let mut m = HashMap::new();
        m.insert("chrome", "chrome");
        m.insert("google chrome", "chrome");
        m.insert("firefox", "firefox");
        m.insert("edge", "msedge");
        m.insert("word", "winword");
        m.insert("excel", "excel");
        m.insert("powerpoint", "powerpnt");
        m.insert("notepad", "notepad");
        m.insert("calculator", "calc");
        m.insert("explorer", "explorer");
        m.insert("cmd", "cmd");
        m.insert("powershell", "powershell");
        m.insert("task manager", "taskmgr");
        m.insert("control panel", "control");
        m.insert("settings", "ms-settings:");
        m.insert("spotify", "spotify");
        m.insert("discord", "discord");
        m.insert("telegram", "telegram");
        m.insert("steam", "steam");
        m.insert("vscode", "code");
        m.insert("visual studio code", "code");
        m.insert("блокнот", "notepad");
        m.insert("калькулятор", "calc");
        m.insert("проводник", "explorer");
        m.insert("ворд", "winword");
        m.insert("эксель", "excel");
        m.insert("хром", "chrome");
        m.insert("браузер", "chrome");
        m.insert("ютуб", "https://youtube.com");
        m.insert("гугл", "https://google.com");
        m.insert("гмейл", "https://gmail.com");
        m
    }

    pub fn open_app_and_wait(app_name: &str, window_title: &str) -> Result<String, String> {
        Self::open_app(app_name)?;
        
        for _ in 0..20 {
            std::thread::sleep(std::time::Duration::from_millis(500));
            #[cfg(target_os = "windows")]
            {
                let automation = uiautomation::UIAutomation::new().map_err(|e| e.to_string())?;
                let matcher = automation.create_matcher().contains_name(window_title).depth(1);
                if let Ok(_) = matcher.find_first() {
                    return Ok(format!("Приложение {} открыто, окно {} готово.", app_name, window_title));
                }
            }
        }
        
        Err(format!("Таймаут ожидания окна '{}'", window_title))
    }
    pub fn focus_window(window_title: &str) -> Result<String, String> {
        #[cfg(target_os = "windows")]
        {
            let automation = uiautomation::UIAutomation::new().map_err(|e| e.to_string())?;
            let matcher = automation.create_matcher().contains_name(window_title).depth(1);
            if let Ok(element) = matcher.find_first() {
                element.set_focus().map_err(|e| e.to_string())?;
                return Ok(format!("Окно '{}' сфокусировано.", window_title));
            }
        }
        Err(format!("Окно '{}' не найдено.", window_title))
    }
}
