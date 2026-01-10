use serde::{Deserialize, Serialize};
use std::process::Command;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProcessNode {
    pub pid: u32,
    pub name: String,
    pub path: String,
    pub cpu_usage: f64,
    pub memory_usage: u64,
    pub parent_pid: u32,
    pub start_time: String,
    pub window_title: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WindowNode {
    pub title: String,
    pub process_id: u32,
    pub is_visible: bool,
    pub class_name: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemSnapshot {
    pub processes: Vec<ProcessNode>,
    pub windows: Vec<WindowNode>,
    pub timestamp: u64,
}

pub fn get_system_snapshot() -> Result<SystemSnapshot, String> {
    #[cfg(target_os = "windows")]
    {
        // Efficient PowerShell script using Get-Process instead of CimInstance
        let ps_script = r#"
            $procs = Get-Process | Select-Object Id, ProcessName, @{Name='ParentId';Expression={(Get-WmiObject Win32_Process -Filter "ProcessId=$($_.Id)").ParentProcessId}}, WorkingSet64, MainWindowTitle
            $snapshot = @{
                processes = $procs | ForEach-Object {
                    @{
                        pid = $_.Id
                        name = $_.ProcessName
                        memory_usage = $_.WorkingSet64
                        parent_pid = if ($_.ParentId) { $_.ParentId } else { 0 }
                        window_title = $_.MainWindowTitle
                    }
                }
                windows = $procs | Where-Object { $_.MainWindowTitle } | ForEach-Object {
                    @{
                        title = $_.MainWindowTitle
                        process_id = $_.Id
                    }
                }
            }
            $snapshot | ConvertTo-Json -Depth 2 -Compress
        "#;

        let output = Command::new("powershell")
            .args(&["-Command", ps_script])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Failed to execute PowerShell: {}", e))?;

        if !output.status.success() {
             return Err(String::from_utf8_lossy(&output.stderr).to_string());
        }

        let raw_json = String::from_utf8_lossy(&output.stdout);
        let snapshot: serde_json::Value = serde_json::from_str(&raw_json)
             .map_err(|e| format!("JSON parse error: {}", e))?;

        let mut processes = Vec::new();
        if let Some(proc_arr) = snapshot["processes"].as_array() {
            for p in proc_arr {
                processes.push(ProcessNode {
                    pid: p["pid"].as_u64().unwrap_or(0) as u32,
                    name: p["name"].as_str().unwrap_or("").to_string(),
                    path: p["path"].as_str().unwrap_or("").to_string(),
                    cpu_usage: 0.0,
                    memory_usage: p["memory_usage"].as_u64().unwrap_or(0),
                    parent_pid: p["parent_pid"].as_u64().unwrap_or(0) as u32,
                    start_time: p["start_time"].as_str().unwrap_or("").to_string(),
                    window_title: p["window_title"].as_str().map(|s| s.to_string()),
                });
            }
        }

        let mut windows = Vec::new();
        if let Some(win_arr) = snapshot["windows"].as_array() {
            for w in win_arr {
                windows.push(WindowNode {
                    title: w["title"].as_str().unwrap_or("").to_string(),
                    process_id: w["process_id"].as_u64().unwrap_or(0) as u32,
                    is_visible: w["is_visible"].as_bool().unwrap_or(false),
                    class_name: w["class_name"].as_str().unwrap_or("").to_string(),
                });
            }
        }

        use std::time::{SystemTime, UNIX_EPOCH};
        let timestamp = SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_secs();

        Ok(SystemSnapshot {
            processes,
            windows,
            timestamp,
        })
    }
    
    #[cfg(not(target_os = "windows"))]
    Err("Not supported on non-Windows".to_string())
}
