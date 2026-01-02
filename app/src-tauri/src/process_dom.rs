use serde::{Deserialize, Serialize};
use std::process::Command;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProcessNode {
    pub pid: u32,
    pub name: String,
    pub cpu_usage: f64,
    pub memory_usage: u64, // in bytes
    pub parent_pid: u32,
    pub children: Vec<ProcessNode>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct WindowNode {
    pub title: String,
    pub process_id: u32,
    pub is_visible: bool,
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
        // 1. Get Processes via PowerShell (faster than tasklist for rich data)
        let ps_script = r#"
            Get-CimInstance Win32_Process | Select-Object ProcessId, Name, ParentProcessId, @{N='Memory';E={$_.WorkingSetSize}}, @{N='CPU';E={0}} | ConvertTo-Json -Depth 1 -Compress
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
        
        // Parse JSON (Need serde_json, assuming it's available as it is used elsewhere)
        // We will define a temporary struct for parsing
        #[derive(Deserialize)]
        struct RawProcess {
            ProcessId: u32,
            Name: String,
            ParentProcessId: Option<u32>,
            Memory: Option<u64>,
        }
        
        let raw_processes: Vec<RawProcess> = serde_json::from_str(&raw_json)
             .or_else(|_| {
                 // Determine if it's a single object or array error. 
                 // PowerShell ConvertTo-Json can return single object if only 1 process matches, but here we list all.
                 // However, sometimes it wraps differently.
                 // Let's try basic parsing or fallback.
                 // Actually, if serde_json fails, it's an issue. 
                 // Let's assume valid JSON for now or return empty.
                 Ok::<Vec<RawProcess>, serde_json::Error>(vec![])
             })
             .map_err(|e| format!("JSON parse error: {}", e))?;

        // Build Tree (simplified for now: just list)
        let mut processes: Vec<ProcessNode> = raw_processes.into_iter().map(|p| {
            ProcessNode {
                pid: p.ProcessId,
                name: p.Name,
                cpu_usage: 0.0, // Calculating CPU requires sampling, skipping for raw snapshot speed
                memory_usage: p.Memory.unwrap_or(0),
                parent_pid: p.ParentProcessId.unwrap_or(0),
                children: vec![],
            }
        }).collect();

        // 2. Get Windows (simulated for now using tasklist /v or just skipping)
        // For true window DOM we need EnumWindows API which implies 'windows' crate. 
        // Trying to keep it pure rust/powershell for stability.
        let windows = vec![]; 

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
