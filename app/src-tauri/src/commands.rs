use std::process::Command;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
use tauri::command;

#[command]
pub fn open_url(url: &str) {
    #[cfg(target_os = "windows")]
    Command::new("cmd")
        .args(["/C", "start", url])
        .creation_flags(0x08000000)
        .spawn()
        .ok();

    #[cfg(target_os = "macos")]
    Command::new("open").arg(url).spawn().ok();

    #[cfg(target_os = "linux")]
    Command::new("xdg-open").arg(url).spawn().ok();
}

#[command]
pub fn execute_system_command(command: &str) {
    // SECURITY PATCH: Prevent executing natural language queries as shell commands
    // If command is long and has spaces, it's likely a chat message or AI prompt that leaked through.
    if command.len() > 15 && command.contains(' ') {
        println!("⚠️ Ignored unsafe system command execution: {}", command);
        return;
    }

    // Basic implementation for running shell commands
    // WARNING: Be careful with this in production
    #[cfg(target_os = "windows")]
    Command::new("powershell")
        .args(["-Command", command])
        .creation_flags(0x08000000)
        .spawn()
        .ok();
}
