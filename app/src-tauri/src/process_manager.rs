use std::process::{Command, Stdio};
use std::path::PathBuf;
use std::os::windows::process::CommandExt;

pub struct ProcessManager;

impl ProcessManager {
    /// Checks if a process is running by name (e.g. "ollama.exe")
    pub fn is_process_running(process_name: &str) -> bool {
        let output = Command::new("tasklist")
            .args(&["/FI", &format!("IMAGENAME eq {}", process_name), "/NH"])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .output();

        match output {
            Ok(o) => {
                 let stdout = String::from_utf8_lossy(&o.stdout);
                 stdout.contains(process_name)
            }
            Err(_) => false,
        }
    }

    /// Attempts to find and start Ollama
    pub fn ensure_ollama_running() -> Result<(), String> {
        if Self::is_process_running("ollama.exe") {
            println!("✅ Ollama is already running.");
            return Ok(());
        }

        println!("⚠️ Ollama not running. Attempting to start...");

        // Common paths for Ollama on Windows, including user's custom D: drive
        let paths = vec![
            PathBuf::from(r"D:\Ollama\ollama.exe"),
            PathBuf::from(r"D:\Programs\Ollama\ollama.exe"),
            PathBuf::from(r"D:\Custom\Monarch-AI-Tools\Ollama\ollama.exe"),
            PathBuf::from(r"C:\Users\Mukhammadamin\AppData\Local\Programs\Ollama\ollama.exe"),
            PathBuf::from(r"C:\Program Files\Ollama\ollama.exe"),
            PathBuf::from(r"C:\Users\Mukhammadamin\AppData\Local\Ollama\ollama.exe"),
        ];

        let exe_path = paths.into_iter().find(|p| p.exists());

        if let Some(path) = exe_path {
            println!("🚀 Found Ollama at {:?}. Launching 'serve'...", path);
            
            // Spawn Ollama serve in background
            Command::new(path)
                .arg("serve")
                .creation_flags(0x08000000) // CREATE_NO_WINDOW
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
                .map_err(|e| format!("Failed to spawn Ollama: {}", e))?;

            // Give it a moment to initialize
            std::thread::sleep(std::time::Duration::from_secs(2));
            Ok(())
        } else {
            Err("Ollama executable not found in common locations. Please install Ollama or launch manually.".to_string())
        }
    }

    pub fn launch_neural_cortex() {
         std::thread::spawn(|| {
            // Check if server is already running (simple check by port or just try launch)
            // For now, simple launch.
            let script_path = "d:/Projects/Monarch-AI/neural_engine/server.py";
            
            #[cfg(target_os = "windows")]
            let _ = Command::new("python")
                .arg(script_path)
                .creation_flags(0x08000000) // CREATE_NO_WINDOW
                .spawn();
        });
    }
}
