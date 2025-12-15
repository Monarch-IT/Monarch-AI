use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use reqwest::Client;
use serde_json::json;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AiResponse {
    pub r#type: String, // "action", "answer", "question"
    pub command: Option<String>,
    pub target: Option<String>,
    pub response: Option<String>,
}

pub struct LocalAI {
    db_path: PathBuf,
    client: Client,
    model_name: String,
}

impl LocalAI {
    pub fn new(db_path: PathBuf) -> Self {
        Self { 
            db_path,
            client: Client::new(),
            model_name: String::new(), // Will be set in load_model
        }
    }

    pub async fn load_model(&mut self, _app_handle: &tauri::AppHandle) -> Result<(), String> {
        println!("⏳ Connecting to Local AI (Ollama)...");
        // Test connection and get models
        let res = self.client.get("http://localhost:11434/api/tags").send().await;
        
        match res {
            Ok(resp) => {
                if resp.status().is_success() {
                    // Parse model list
                    let body = resp.text().await.unwrap_or_default();
                    let json: serde_json::Value = serde_json::from_str(&body)
                        .map_err(|_| "Failed to parse model list".to_string())?;
                    
                    if let Some(models) = json["models"].as_array() {
                        if models.is_empty() {
                            return Err("Ollama is running but no models are installed. Run 'ollama pull llama3'".to_string());
                        }

                        // Smart selection: Prefer llama3, then mistral, then others
                        let model_names: Vec<String> = models.iter()
                            .filter_map(|m| m["name"].as_str().map(|s| s.to_string()))
                            .collect();

                        let selected = if let Some(m) = model_names.iter().find(|n| n.contains("llama3")) {
                            m.clone()
                        } else if let Some(m) = model_names.iter().find(|n| n.contains("mistral")) {
                            m.clone()
                        } else if let Some(m) = model_names.iter().find(|n| n.contains("gemma")) {
                            m.clone()
                        } else if let Some(m) = model_names.iter().find(|n| n.contains("phi")) {
                            m.clone()
                        } else {
                            model_names[0].clone() // Fallback to first available
                        };

                        println!("✅ Local AI (Ollama) connected. Using model: {}", selected);
                        self.model_name = selected;
                        Ok(())
                    } else {
                        Err("Invalid Ollama response format".to_string())
                    }
                } else {
                    println!("⚠️ Local AI reachable but returned status: {}", resp.status());
                    Err(format!("Ollama status error: {}", resp.status()))
                }
            }
            Err(e) => {
                println!("❌ Could not connect to Ollama at http://localhost:11434.");
                Err(format!("Connection error: {}. Ensure 'ollama serve' is running.", e))
            }
        }
    }

    pub async fn ask(&self, user_input: &str, context: Option<&str>) -> Result<AiResponse, String> {
        if self.model_name.is_empty() {
             return Err("AI Model not loaded. Check Ollama connection.".to_string());
        }

        let system_prompt = r#"You are Monarch AI, an advanced autonomous desktop assistant.
Your goal is to intelligently help the user by either executing system commands or engaging in helpful conversation.
You MUST output your response in STRICT JSON format. Do not output markdown blocks or extra text.

SCHEMA:
{
  "type": "action" | "answer" | "question",
  "command": "open_app" | "open_url" | "system_control" | "file_operation" | "office" | "search" | null,
  "target": "string (app name, url, volume_50, etc)" | null,
  "response": "Brief text to speak to the user"
}

RULES:
1. If the user greets (Hello, Hi) or asks a general question -> set "type": "answer", "command": null.
2. If the user gives a command (Open Chrome, Volume 50, Shutdown) -> set "type": "action", "command": "...", "target": "...".
3. If the command is unclear -> set "type": "question".
4. For "Volume 50" -> command: "system_control", target: "volume_50".
5. For "Open Youtube" -> command: "open_url", target: "youtube.com".

EXAMPLES:

User: "Привет" (Hello)
AI: {"type": "answer", "command": null, "target": null, "response": "Привет! Чем могу помочь?"}

User: "Как дела?" (How are you?)
AI: {"type": "answer", "command": null, "target": null, "response": "Всё отлично! Готов к работе."}

User: "Открой Google Chrome"
AI: {"type": "action", "command": "open_app", "target": "chrome", "response": "Запускаю Chrome."}

User: "Звук на 50"
AI: {"type": "action", "command": "system_control", "target": "volume_50", "response": "Устанавливаю громкость на 50%."}

User: "Кто такой Илон Маск?"
AI: {"type": "answer", "command": null, "target": null, "response": "Илон Маск — это генеральный директор SpaceX и Tesla."}

User: "Создай папку Work"
AI: {"type": "action", "command": "file_operation", "target": "create_folder|Work", "response": "Создаю папку Work."}
"#;
        
        // Build Prompt
        let full_prompt = format!("{}\nContext: {}\nUser: {}\nAI:", system_prompt, context.unwrap_or("None"), user_input);

        let request_body = json!({
            "model": self.model_name,
            "prompt": full_prompt,
            "stream": false,
            "format": "json" // Ollama supports strict JSON mode
        });

        println!("📤 Sending request to Ollama ({})", self.model_name);

        let res = self.client.post("http://localhost:11434/api/generate")
            .json(&request_body)
            .send()
            .await
            .map_err(|e| format!("Failed to send request: {}", e))?;

        if !res.status().is_success() {
            return Err(format!("Ollama API returned error: {}", res.status()));
        }

        let body_text = res.text().await.map_err(|e| format!("Failed to read body: {}", e))?;
        
        // Parse Ollama Response (Line-by-line JSON if streaming, but we used stream:false)
        // Ollama 'generate' response structure: { "response": "actual text", "done": true, ... }
        let ollama_json: serde_json::Value = serde_json::from_str(&body_text)
            .map_err(|e| format!("Failed to parse Ollama wrapper JSON: {}", e))?;

        let actual_response_text = ollama_json["response"].as_str()
            .ok_or("No 'response' field in Ollama output")?;

        // Now parse the INNER JSON (our schema)
        let ai_response = match serde_json::from_str::<AiResponse>(actual_response_text) {
            Ok(parsed) => parsed,
            Err(_) => {
                // Fallback if not JSON
                AiResponse {
                    r#type: "answer".to_string(),
                    command: None,
                    target: None, // explicit None
                    response: Some(actual_response_text.to_string()),
                }
            }
        };

        Ok(ai_response)
    }
}
