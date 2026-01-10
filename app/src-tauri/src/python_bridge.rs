// Python AI Bridge - Connects Rust to Python Intelligence Service
// Enables advanced reasoning, code generation, and autonomous task execution

use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;

const PYTHON_SERVICE_URL: &str = "http://127.0.0.1:8765";

#[derive(Debug, Serialize, Deserialize)]
pub struct PythonAiResponse {
    pub success: bool,
    pub response: String,
    pub error: Option<String>,
    pub task_type: Option<String>,
}

pub struct PythonBridge {
    client: Client,
    process: Mutex<Option<Child>>,
}

impl PythonBridge {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(Duration::from_secs(120))
            .build()
            .unwrap_or_else(|_| Client::new());

        Self {
            client,
            process: Mutex::new(None),
        }
    }

    /// Start the Python AI service
    pub fn start_service(&self) -> Result<(), String> {
        let mut proc = self.process.lock().map_err(|e| e.to_string())?;
        
        if proc.is_some() {
            println!("🐍 Python AI Service already running");
            return Ok(());
        }

        // Get the path to the Python script
        let script_path = std::env::current_exe()
            .ok()
            .and_then(|p| p.parent().map(|p| p.to_path_buf()))
            .map(|p| p.join("resources").join("python").join("ai_service.py"))
            .unwrap_or_else(|| std::path::PathBuf::from("resources/python/ai_service.py"));

        println!("🐍 Starting Python AI Service from: {:?}", script_path);

        let child = Command::new("python")
            .arg(&script_path)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| format!("Failed to start Python service: {}", e))?;

        *proc = Some(child);
        
        // Wait a bit for service to start
        std::thread::sleep(Duration::from_secs(2));
        
        println!("✅ Python AI Service started");
        Ok(())
    }

    /// Stop the Python AI service
    pub fn stop_service(&self) {
        if let Ok(mut proc) = self.process.lock() {
            if let Some(mut child) = proc.take() {
                let _ = child.kill();
                println!("🛑 Python AI Service stopped");
            }
        }
    }

    /// Check if service is healthy
    pub async fn health_check(&self) -> bool {
        match self.client.get(format!("{}/health", PYTHON_SERVICE_URL)).send().await {
            Ok(resp) => resp.status().is_success(),
            Err(_) => false,
        }
    }

    /// Send a thinking request to Python AI
    pub async fn think(&self, prompt: &str, task_type: &str, context: &str) -> Result<PythonAiResponse, String> {
        let body = json!({
            "prompt": prompt,
            "task_type": task_type,
            "context": context
        });

        self.post_request("/think", body).await
    }

    /// Generate code
    pub async fn generate_code(&self, description: &str, language: &str) -> Result<PythonAiResponse, String> {
        let body = json!({
            "description": description,
            "language": language
        });

        self.post_request("/code", body).await
    }

    /// Compose a message
    pub async fn compose_message(&self, recipient: &str, topic: &str, tone: &str) -> Result<PythonAiResponse, String> {
        let body = json!({
            "recipient": recipient,
            "topic": topic,
            "tone": tone
        });

        self.post_request("/message", body).await
    }

    /// Plan a task
    pub async fn plan_task(&self, task: &str) -> Result<PythonAiResponse, String> {
        let body = json!({
            "task": task
        });

        self.post_request("/plan", body).await
    }

    /// Analyze situation and suggest action
    pub async fn analyze(&self, situation: &str, goal: &str) -> Result<PythonAiResponse, String> {
        let body = json!({
            "situation": situation,
            "goal": goal
        });

        self.post_request("/analyze", body).await
    }

    async fn post_request(&self, endpoint: &str, body: serde_json::Value) -> Result<PythonAiResponse, String> {
        let url = format!("{}{}", PYTHON_SERVICE_URL, endpoint);
        
        let resp = self.client
            .post(&url)
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("Request failed: {}", e))?;

        if !resp.status().is_success() {
            return Err(format!("Service returned error: {}", resp.status()));
        }

        let result: PythonAiResponse = resp
            .json()
            .await
            .map_err(|e| format!("Failed to parse response: {}", e))?;

        Ok(result)
    }
}

impl Drop for PythonBridge {
    fn drop(&mut self) {
        self.stop_service();
    }
}
