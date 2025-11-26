use std::process::Command;
use tauri::command;

#[command]
pub fn open_url(url: &str) {
    #[cfg(target_os = "windows")]
    Command::new("cmd").args(["/C", "start", url]).spawn().ok();

    #[cfg(target_os = "macos")]
    Command::new("open").arg(url).spawn().ok();

    #[cfg(target_os = "linux")]
    Command::new("xdg-open").arg(url).spawn().ok();
}

#[command]
pub fn execute_system_command(command: &str) {
    // Basic implementation for running shell commands
    // WARNING: Be careful with this in production
    #[cfg(target_os = "windows")]
    Command::new("cmd").args(["/C", command]).spawn().ok();
}
