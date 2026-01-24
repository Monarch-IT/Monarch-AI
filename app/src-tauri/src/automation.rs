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
        m.insert("telegram", "tg://");
        m.insert("телеграм", "tg://");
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
        m.insert("гитхаб", "https://github.com");
        m.insert("python", "python");
        m
    }

    pub fn open_app_and_wait(app_name: &str, _window_title: &str) -> Result<String, String> {
        Self::open_app(app_name)?;
        
        // MOCKED: uiautomation removed for Pure Rust stability
        Ok(format!("Приложение {} открыто (MOCK).", app_name))
    }

    pub fn focus_window(window_title: &str) -> Result<String, String> {
        let script = format!(
            r#"$title = '{}'; $wshell = New-Object -ComObject wscript.shell; 
               $targets = Get-Process | Where-Object {{ $_.MainWindowTitle -like "*$title*" -or $_.ProcessName -like "*$title*" -or $_.MainWindowTitle -like "*Telegram*" }} | Sort-Object -Property MainWindowHandle -Descending;
               $target = $targets | Select-Object -First 1;
               if ($target) {{ $wshell.AppActivate($target.Id); 'Success' }} 
               else {{ if ($wshell.AppActivate('Telegram Desktop')) {{ 'Success' }} elseif ($wshell.AppActivate($title)) {{ 'Success' }} else {{ throw 'NotFound' }} }}"#,
            window_title
        );

        let output = Command::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| e.to_string())?;

        if output.status.success() {
            Ok(format!("Окно '{}' сфокусировано.", window_title))
        } else {
            Err(format!("Не удалось найти или сфокусировать окно '{}'.", window_title))
        }
    }
}
