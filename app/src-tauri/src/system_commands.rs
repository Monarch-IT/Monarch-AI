use std::fs;
use std::os::windows::process::CommandExt;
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
        StdCommand::new("powershell")
            .args(&["-Command", &format!("Start-Process '{}'", path)])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to open file: {}", e))?;
    }

    Ok(format!("Открываю файл: {}", path))
}

// Volume Control
pub fn set_volume(level: u32) -> Result<String, String> {
    let level = level.min(100);

    #[cfg(target_os = "windows")]
    {
        // PowerShell script to set absolute volume using CoreAudioApi (via WScript/C# approach is complex,
        // using a simpler approach: NirCmd is best but unavailable.
        // We will use a calculated number of keypresses relative to 0 by muting first).
        //
        // Strategy: Mute (to 0 state effectively if we could), but Mute is a toggle.
        // Better Strategy: Send VolumeDown 50 times (to ensure 0), then VolumeUp 'level/2' times (assuming 2% per step).
        // Windows default step is usually 2%. So 50 steps = 100%.

        let steps = (level as f32 / 2.0).ceil() as i32;

        let script = format!(
            "$obj = New-Object -ComObject WScript.Shell; \
             for($i=0; $i -lt 50; $i++) {{ $obj.SendKeys([char]174) }}; \
             Start-Sleep -Milliseconds 100; \
             for($i=0; $i -lt {}; $i++) {{ $obj.SendKeys([char]175) }}",
            steps
        );

        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .spawn()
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
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to mute: {}", e))?;
    }

    Ok("Звук переключен".to_string())
}

pub fn volume_up() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]175)",
            ])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to increase volume: {}", e))?;
    }
    Ok("Громкость увеличена".to_string())
}

pub fn volume_down() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]174)",
            ])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to decrease volume: {}", e))?;
    }
    Ok("Громкость уменьшена".to_string())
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
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to switch desktop: {}", e))?;
    }

    Ok(format!("Переключаю рабочий стол: {}", direction))
}

// Управление яркостью
pub fn set_brightness(level: u32) -> Result<String, String> {
    let level = level.min(100).max(0);
    #[cfg(target_os = "windows")]
    {
        let script = format!(
            "(Get-WmiObject -Namespace root/wmi -Class WmiMonitorBrightnessMethods).WmiSetBrightness(1, {})",
            level
        );
        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to set brightness: {}", e))?;
    }
    Ok(format!("Яркость установлена на {}%", level))
}

// Улучшенное сканирование приложений через PowerShell
pub fn scan_installed_apps() -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("powershell")
            .args(&[
                "-Command",
                "Get-StartApps | Select-Object -ExpandProperty Name",
            ])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to scan apps: {}", e))?;

        let text = String::from_utf8_lossy(&output.stdout);
        let mut apps: Vec<String> = text
            .lines()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect();

        apps.sort();
        apps.dedup();
        Ok(apps)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(vec![])
    }
}

// Музыка
pub fn play_music() -> Result<String, String> {
    // 1. Попытка открыть приложение Яндекс.Музыка
    if let Ok(msg) = launch_app("Yandex Music") {
        return Ok(msg);
    }
    if let Ok(msg) = launch_app("Яндекс Музыка") {
        return Ok(msg);
    }

    // 2. Если приложения нет, открываем веб-версию
    open_website("https://music.yandex.ru/home")
}

pub fn restart_as_admin() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let exe_path = std::env::current_exe().map_err(|e| e.to_string())?;
        let exe_str = exe_path.to_str().ok_or("Invalid path")?;
        
        let script = format!("Start-Process -FilePath '{}' -Verb RunAs", exe_str);
        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to restart as admin: {}", e))?;
            
        // Exit current instance
        std::process::exit(0);
    }
    #[cfg(not(target_os = "windows"))]
    Err("Not supported".to_string())
}

// Улучшенный запуск приложений с использованием Get-StartApps и прямых путей
pub fn launch_app(app_name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        // 0. SPECIAL CASE: Telegram (multi-path search)
        if app_name.to_lowercase().contains("telegram") {
            // 0.1 Try Protocol Launch (Works for Store and Desktop)
            if StdCommand::new("cmd")
                .args(&["/C", "start", "tg://"])
                .creation_flags(0x08000000)
                .spawn()
                .is_ok() {
                return Ok("Telegram launched via protocol".to_string());
            }

            // 0.2 Fallback to manual path search
            let appdata = std::env::var("APPDATA").unwrap_or_default();
            let local_appdata = std::env::var("LOCALAPPDATA").unwrap_or_default();
            
            let possible_paths = vec![
                format!("{}\\Telegram Desktop\\Telegram.exe", appdata),
                format!("{}\\Telegram Desktop\\Telegram.exe", local_appdata),
                "C:\\Program Files\\Telegram Desktop\\Telegram.exe".to_string(),
                "C:\\Program Files (x86)\\Telegram Desktop\\Telegram.exe".to_string(),
            ];

            for path in possible_paths {
                if std::path::Path::new(&path).exists() {
                    StdCommand::new(&path)
                        .spawn()
                        .map_err(|e| format!("Failed to launch Telegram from {}: {}", path, e))?;
                    return Ok(format!("Telegram launched from {}", path));
                }
            }
        }

        // 1. Прямой запуск через CMD (самый быстрый и легкий способ)
        if StdCommand::new("cmd")
            .args(&["/C", "start", "", app_name])
            .creation_flags(0x08000000)
            .spawn()
            .is_ok() {
            return Ok(format!("Приложение '{}' запущено через CMD", app_name));
        }

        // 2. Поиск ярлыка в меню пуск
        let start_menu_paths = vec![
            format!(
                "{}\\Microsoft\\Windows\\Start Menu\\Programs",
                std::env::var("APPDATA").unwrap_or_default()
            ),
            "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs".to_string(),
        ];

        let target_name = app_name.to_lowercase();
        let mut best_match: Option<String> = None;
        let mut best_score = 0.0;

        for dir in start_menu_paths {
            find_best_shortcut(&dir, &target_name, &mut best_match, &mut best_score);
        }

        if let Some(path) = best_match {
            StdCommand::new("cmd")
                .args(&["/C", "start", "", &path])
                .creation_flags(0x08000000)
                .spawn()
                .map_err(|e| format!("Failed to launch shortcut: {}", e))?;
            return Ok(format!("Запускаю ярлык: {}", app_name));
        }

        // 3. Резервный метод: PowerShell Get-StartApps (если CMD не справился)
        let script = format!(
            "$app = Get-StartApps | Where-Object {{ $_.Name -like '*{}*' }} | Select-Object -First 1; if ($app) {{ Start-Process $app.AppID }}",
            app_name
        );

        let output = StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .output();

        // 3. Прямой запуск (если это .exe или в PATH)
        let direct_launch = StdCommand::new("cmd")
            .args(&["/C", "start", "", app_name])
            .creation_flags(0x08000000)
            .spawn();

        if direct_launch.is_ok() {
            return Ok(format!("Запускаю: {}", app_name));
        }
    }

    Err(format!("Приложение '{}' не найдено", app_name))
}

fn find_best_shortcut(
    dir: &str,
    target_name: &str,
    best_match: &mut Option<String>,
    best_score: &mut f64,
) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            if let Ok(file_type) = entry.file_type() {
                if file_type.is_dir() {
                    if let Some(path) = entry.path().to_str() {
                        find_best_shortcut(path, target_name, best_match, best_score);
                    }
                } else if let Some(name) = entry.file_name().to_str() {
                    let name_lower = name.to_lowercase();
                    if name_lower.ends_with(".lnk") {
                        let clean_name = name_lower.replace(".lnk", "");

                        // Точное совпадение
                        if clean_name == target_name {
                            *best_match = entry.path().to_str().map(|s| s.to_string());
                            *best_score = 1.0;
                            return;
                        }

                        // Содержит
                        if clean_name.contains(target_name) {
                            let score = target_name.len() as f64 / clean_name.len() as f64;
                            if score > *best_score {
                                *best_score = score;
                                *best_match = entry.path().to_str().map(|s| s.to_string());
                            }
                        }
                    }
                }
            }
        }
    }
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
        StdCommand::new("powershell")
            .args(&["-Command", &format!("Start-Process '{}'", full_url)])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to open website: {}", e))?;
    }

    Ok(format!("Открываю сайт: {}", full_url))
}

// ============ РАСШИРЕННАЯ БИБЛИОТЕКА КОМАНД ============

// Файловые операции
pub fn create_folder(path: &str) -> Result<String, String> {
    std::fs::create_dir_all(path).map_err(|e| format!("Failed to create folder: {}", e))?;
    Ok(format!("Папка создана: {}", path))
}

pub fn move_file(from: &str, to: &str) -> Result<String, String> {
    std::fs::rename(from, to).map_err(|e| format!("Failed to move file: {}", e))?;
    Ok(format!("Файл перемещен: {} -> {}", from, to))
}

pub fn copy_file(from: &str, to: &str) -> Result<String, String> {
    std::fs::copy(from, to).map_err(|e| format!("Failed to copy file: {}", e))?;
    Ok(format!("Файл скопирован: {} -> {}", from, to))
}

pub fn rename_file(from: &str, to: &str) -> Result<String, String> {
    std::fs::rename(from, to).map_err(|e| format!("Failed to rename file: {}", e))?;
    Ok(format!("Файл переименован: {} -> {}", from, to))
}

pub fn search_files(directory: &str, pattern: &str) -> Result<Vec<String>, String> {
    let mut results = Vec::new();
    if let Ok(entries) = fs::read_dir(directory) {
        for entry in entries.flatten() {
            if let Some(name) = entry.file_name().to_str() {
                if name.contains(pattern) {
                    if let Some(path) = entry.path().to_str() {
                        results.push(path.to_string());
                    }
                }
            }
        }
    }
    Ok(results)
}

// Системные команды
pub fn shutdown_system() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("shutdown")
            .args(&["/s", "/t", "0"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to shutdown: {}", e))?;
    }
    Ok("Система выключается...".to_string())
}

pub fn restart_system() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("shutdown")
            .args(&["/r", "/t", "0"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to restart: {}", e))?;
    }
    Ok("Система перезагружается...".to_string())
}

pub fn sleep_system() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("rundll32.exe")
            .args(&["powrprof.dll,SetSuspendState", "0,1,0"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to sleep: {}", e))?;
    }
    Ok("Система переходит в режим сна...".to_string())
}

pub fn lock_screen() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("rundll32.exe")
            .args(&["user32.dll,LockWorkStation"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to lock: {}", e))?;
    }
    Ok("Экран заблокирован".to_string())
}

pub fn get_system_info() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("systeminfo")
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to get system info: {}", e))?;

        let info = String::from_utf8_lossy(&output.stdout);
        Ok(info.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

// Управление окнами
pub fn minimize_window(window_name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let script = format!(
            "$wshell = New-Object -ComObject wscript.shell; $wshell.AppActivate('{}'); Start-Sleep -Milliseconds 100; $wshell.SendKeys('% n')",
            window_name
        );
        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to minimize window: {}", e))?;
    }
    Ok(format!("Окно '{}' свернуто", window_name))
}

pub fn close_window(window_name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("taskkill")
            .args(&["/FI", &format!("WINDOWTITLE eq {}", window_name), "/F"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to close window: {}", e))?;
    }
    Ok(format!("Окно '{}' закрыто", window_name))
}

// Управление процессами
pub fn kill_process(pid: u32) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("taskkill")
            .args(&["/PID", &pid.to_string(), "/F"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to kill process: {}", e))?;
    }
    Ok(format!("Процесс PID {} остановлен", pid))
}

pub fn kill_process_by_name(name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("taskkill")
            .args(&["/IM", name, "/F"])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to kill process {}: {}", name, e))?;
    }
    Ok(format!("Процесс '{}' остановлен", name))
}

pub fn suspend_process(pid: u32) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let script = format!(
            "$proc = Get-Process -Id {}; if($proc) {{ (New-Object -ComObject WScript.Shell).Exec('powershell -Command \"[void](New-Object -ComObject Shell.Application).NameSpace(0).ParseName(''C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe'').InvokeVerb(''RunAs'')\"'); }}",
            pid
        );
        // Using a better way: ps-suspend or similar, but for now we'll use a known trick with NTDLL or skip
        // Actually, let's use a simpler PowerShell script that calls NTDLL via Add-Type for reliable suspend
        let ps_suspend = format!(r#"
            $code = '[DllImport("ntdll.dll")] public static extern uint NtSuspendProcess(IntPtr ProcessHandle);'; 
            $type = Add-Type -MemberDefinition $code -Name 'Win32' -Namespace 'Kernel' -PassThru; 
            $proc = Get-Process -Id {}; 
            $type::NtSuspendProcess($proc.Handle)
        "#, pid);
        
        StdCommand::new("powershell")
            .args(&["-Command", &ps_suspend])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to suspend: {}", e))?;
    }
    Ok(format!("Процесс {} приостановлен", pid))
}

pub fn resume_process(pid: u32) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let ps_resume = format!(r#"
            $code = '[DllImport("ntdll.dll")] public static extern uint NtResumeProcess(IntPtr ProcessHandle);'; 
            $type = Add-Type -MemberDefinition $code -Name 'Win32' -Namespace 'Kernel' -PassThru; 
            $proc = Get-Process -Id {}; 
            $type::NtResumeProcess($proc.Handle)
        "#, pid);
        
        StdCommand::new("powershell")
            .args(&["-Command", &ps_resume])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to resume: {}", e))?;
    }
    Ok(format!("Процесс {} возобновлен", pid))
}

pub fn list_processes() -> Result<Vec<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("tasklist")
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to list processes: {}", e))?;

        let list = String::from_utf8_lossy(&output.stdout);
        let processes: Vec<String> = list.lines().skip(3).map(|s| s.to_string()).collect();
        Ok(processes)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

// Сетевые команды
pub fn ping_host(host: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("ping")
            .args(&["-n", "4", host])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to ping: {}", e))?;

        let result = String::from_utf8_lossy(&output.stdout);
        Ok(result.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

pub fn get_ip_address() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("ipconfig")
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to get IP: {}", e))?;

        let result = String::from_utf8_lossy(&output.stdout);
        Ok(result.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Not supported on this platform".to_string())
    }
}

// Медиа управление
pub fn media_play_pause() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]179)",
            ])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to play/pause: {}", e))?;
    }
    Ok("Воспроизведение/Пауза".to_string())
}

pub fn media_next() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]176)",
            ])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to next track: {}", e))?;
    }
    Ok("Следующий трек".to_string())
}

pub fn media_previous() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        StdCommand::new("powershell")
            .args(&[
                "-Command",
                "$obj = New-Object -ComObject WScript.Shell; $obj.SendKeys([char]177)",
            ])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to previous track: {}", e))?;
    }
    Ok("Предыдущий трек".to_string())
}

// Время и дата
pub fn get_current_time() -> Result<String, String> {
    let now = chrono::Local::now();
    Ok(format!("Текущее время: {}", now.format("%H:%M:%S")))
}

pub fn get_current_date() -> Result<String, String> {
    let now = chrono::Local::now();
    Ok(format!("Текущая дата: {}", now.format("%d.%m.%Y")))
}

// Поиск в интернете
pub fn search_web(query: &str) -> Result<String, String> {
    let search_url = format!(
        "https://www.google.com/search?q={}",
        query.replace(" ", "+")
    );
    open_website(&search_url)
}

// --- Autonomous Support Commands ---

/// Поиск установленных IDE (VS Code, PyCharm, Visual Studio)
pub fn find_ide_paths() -> Result<Vec<String>, String> {
    let mut ides = Vec::new();
    let apps = scan_installed_apps()?;
    
    let keywords = ["code", "visual studio", "pycharm", "intellij", "sublime", "notepad++", "clion"];
    
    for app in apps {
        let app_lower = app.to_lowercase();
        if keywords.iter().any(|&k| app_lower.contains(k)) {
            ides.push(app);
        }
    }
    
    Ok(ides)
}

/// Поиск шаблонов или похожих файлов для лабораторных работ
pub fn find_lab_template(subject: &str) -> Result<String, String> {
    let documents_path = std::env::var("USERPROFILE").unwrap_or("C:\\Users\\Public".to_string());
    let search_dir = format!("{}\\Documents", documents_path);
    
    let pattern = format!("*{}*", subject);
    let results = search_files(&search_dir, &pattern)?;
    
    if let Some(first) = results.first() {
        Ok(first.clone())
    } else {
        Err(format!("Шаблон для '{}' не найден", subject))
    }
}

// ========== OFFICE INTEGRATION ==========
// ... (previous office code)

/// Создание документа Word
pub fn create_word_document(name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let documents_path =
            std::env::var("USERPROFILE").unwrap_or("C:\\Users\\Public".to_string());
        let file_path = format!("{}\\Documents\\{}.docx", documents_path, name);

        let script = format!(
            r#"
            $word = New-Object -ComObject Word.Application
            $word.Visible = $true
            $doc = $word.Documents.Add()
            $doc.SaveAs("{}")
            "#,
            file_path.replace("\\", "\\\\")
        );

        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to create Word document: {}", e))?;

        return Ok(format!("Создаю документ Word: {}", name));
    }

    #[cfg(not(target_os = "windows"))]
    Err("Office integration is only available on Windows".to_string())
}

/// Создание таблицы Excel
pub fn create_excel_document(name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let documents_path =
            std::env::var("USERPROFILE").unwrap_or("C:\\Users\\Public".to_string());
        let file_path = format!("{}\\Documents\\{}.xlsx", documents_path, name);

        let script = format!(
            r#"
            $excel = New-Object -ComObject Excel.Application
            $excel.Visible = $true
            $wb = $excel.Workbooks.Add()
            $wb.SaveAs("{}")
            "#,
            file_path.replace("\\", "\\\\")
        );

        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to create Excel document: {}", e))?;

        return Ok(format!("Создаю таблицу Excel: {}", name));
    }

    #[cfg(not(target_os = "windows"))]
    Err("Office integration is only available on Windows".to_string())
}

/// Создание презентации PowerPoint
pub fn create_powerpoint(name: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let documents_path =
            std::env::var("USERPROFILE").unwrap_or("C:\\Users\\Public".to_string());
        let file_path = format!("{}\\Documents\\{}.pptx", documents_path, name);

        let script = format!(
            r#"
            $ppt = New-Object -ComObject PowerPoint.Application
            $ppt.Visible = [Microsoft.Office.Core.MsoTriState]::msoTrue
            $pres = $ppt.Presentations.Add()
            $pres.SaveAs("{}")
            "#,
            file_path.replace("\\", "\\\\")
        );

        StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .spawn()
            .map_err(|e| format!("Failed to create PowerPoint: {}", e))?;

        return Ok(format!("Создаю презентацию: {}", name));
    }

    #[cfg(not(target_os = "windows"))]
    Err("Office integration is only available on Windows".to_string())
}

/// Открыть Word (просто запустить приложение)
pub fn open_word() -> Result<String, String> {
    launch_app("Microsoft Word")
}

/// Открыть Excel (просто запустить приложение)
pub fn open_excel() -> Result<String, String> {
    launch_app("Microsoft Excel")
}

/// Открыть PowerPoint (просто запустить приложение)
pub fn open_powerpoint() -> Result<String, String> {
    launch_app("Microsoft PowerPoint")
}

/// Отправка сообщения в Telegram через UI-автоматизацию
pub fn telegram_send_message(contact: &str, message: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        // Robust Strategy: Focus -> Esc (Clear state) -> Search Contact -> Select -> Message -> Send
        let contact_safe = contact.replace("\"", "'").replace("{", "{{").replace("}", "}}");
        let message_safe = message.replace("\"", "'").replace("{", "{{").replace("}", "}}");
        
        let script = format!(
            r#"
            $wshell = New-Object -ComObject wscript.shell;
            $tg = Get-Process | Where-Object {{ $_.ProcessName -like '*Telegram*' -or $_.MainWindowTitle -like '*Telegram*' }} | Sort-Object -Property MainWindowHandle -Descending | Select-Object -First 1;
            if ($tg) {{
                $wshell.AppActivate($tg.Id);
                Start-Sleep -Milliseconds 500;
                $wshell.SendKeys("{{ESC}}"); Start-Sleep -Milliseconds 200;
                $wshell.SendKeys("{{ESC}}"); Start-Sleep -Milliseconds 400;
                $wshell.SendKeys("{}");
                Start-Sleep -Milliseconds 1500;
                $wshell.SendKeys("{{ENTER}}");
                Start-Sleep -Milliseconds 800;
                $wshell.SendKeys("{}");
                Start-Sleep -Milliseconds 400;
                $wshell.SendKeys("{{ENTER}}");
                "Success"
            }} else {{
                "NotFound"
            }}
            "#,
            contact_safe, message_safe
        );

        let output = StdCommand::new("powershell")
            .args(&["-Command", &script])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to execute Telegram script: {}", e))?;

        let result = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if result == "Success" {
            Ok(format!("Сообщение отправлено {} в Telegram: {}", contact, message))
        } else {
            let _ = launch_app("Telegram");
            Err("Telegram не найден. Я запустил его, попробуйте снова через несколько секунд.".to_string())
        }
    }
    #[cfg(not(target_os = "windows"))]
    Err("Telegram automation is only available on Windows".to_string())
}

/// Выполнение произвольной команды PowerShell
pub fn execute_powershell(command: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let output = StdCommand::new("powershell")
            .args(&["-NoProfile", "-Command", command])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("PowerShell execution failed: {}", e))?;

        if output.status.success() {
            Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
        } else {
            Err(String::from_utf8_lossy(&output.stderr).trim().to_string())
        }
    }
    #[cfg(not(target_os = "windows"))]
    Err("PowerShell is only available on Windows".to_string())
}
