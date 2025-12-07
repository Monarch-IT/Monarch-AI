use reqwest;
use serde::{Deserialize, Serialize};
use rusqlite::Connection;

const OLLAMA_API_URL: &str = "http://127.0.0.1:11434/api/chat";

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AiResponse {
    pub r#type: String,
    pub command: Option<String>,
    pub target: Option<String>,
    pub response: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct OllamaMessage {
    role: String,
    content: String,
}

#[derive(Debug, Serialize)]
struct OllamaOptions {
    num_ctx: i32,
    temperature: f32,
}

#[derive(Debug, Serialize)]
struct OllamaRequest {
    model: String,
    messages: Vec<OllamaMessage>,
    stream: bool,
    format: Option<String>,
    keep_alive: String,
    options: OllamaOptions,
}

#[derive(Debug, Deserialize)]
struct OllamaResponse {
    message: OllamaMessage,
}

pub struct LocalAI {
    db_path: std::path::PathBuf,
    model: String,
}

impl LocalAI {
    pub fn new(db_path: std::path::PathBuf) -> Self {
        Self {
            db_path,
            model: "tinyllama".to_string(),
        }
    }

    pub async fn ask(&self, user_input: &str, context: Option<&str>) -> Result<AiResponse, String> {
        let history_context = self.get_recent_context(2)?;  // Уменьшено для скорости
        let system_prompt = self.build_system_prompt();
        let mut messages = Vec::new();
        
        messages.push(OllamaMessage {
            role: "system".to_string(),
            content: system_prompt,
        });

        if !history_context.is_empty() {
            messages.push(OllamaMessage {
                role: "system".to_string(),
                content: format!("История:\n{}", history_context),
            });
        }

        if let Some(ctx) = context {
            messages.push(OllamaMessage {
                role: "system".to_string(),
                content: format!("Контекст:\n{}", ctx),
            });
        }

        messages.push(OllamaMessage {
            role: "user".to_string(),
            content: user_input.to_string(),
        });

        let response_text = self.query_ollama(messages).await?;
        let ai_response = self.parse_response(&response_text, user_input)?;
        let response_text_to_save = ai_response.response.clone().unwrap_or_default();
        self.save_to_history(user_input, &response_text_to_save)?;
        
        Ok(ai_response)
    }

    async fn query_ollama(&self, messages: Vec<OllamaMessage>) -> Result<String, String> {
        let client = reqwest::Client::new();
        
        let request_body = OllamaRequest {
            model: self.model.clone(),
            messages,
            stream: false,
            format: Some("json".to_string()),
            keep_alive: "-1m".to_string(),
            options: OllamaOptions {
                num_ctx: 512,        // Уменьшен для скорости <0.2s
                temperature: 0.1,    // Минимальная для детерминизма
            },
        };

        let response = client
            .post(OLLAMA_API_URL)
            .json(&request_body)
            .send()
            .await
            .map_err(|e| format!("Ollama request failed: {}", e))?;

        if !response.status().is_success() {
            let status = response.status();
            let error_text = response.text().await.unwrap_or_default();
            
            if status.as_u16() == 404 {
                return Err(format!("Модель '{}' не найдена. Пожалуйста, выполните 'ollama pull {}' в терминале.", self.model, self.model));
            }
            
            return Err(format!("Ollama error {}: {}", status, error_text));
        }

        let ollama_response: OllamaResponse = response
            .json()
            .await
            .map_err(|e| format!("Failed to parse Ollama response: {}", e))?;

        Ok(ollama_response.message.content)
    }

    fn build_system_prompt(&self) -> String {
        r#"You are Monarch AI, a helpful assistant.
RESPONSE FORMAT: JSON ONLY.
Fields:
- "type": "action", "answer", or "question"
- "command": command name (optional)
- "target": command argument (optional)
- "response": text response in Russian

COMMANDS:
- open_app (target: app name)
- open_url (target: url)
- system_control (target: volume_up, volume_down, mute, shutdown, restart, sleep, lock, time, date)
- generate_image (target: description)

EXAMPLES:
User: "Open YouTube"
{"type":"action","command":"open_url","target":"https://youtube.com","response":"Открываю YouTube"}

User: "Generate a cat image"
{"type":"action","command":"generate_image","target":"cat in space","response":"Генерирую изображение кота"}

User: "Activate Protocol Omega" (Unknown command)
{"type":"question","response":"Я не знаю команду 'Activate Protocol Omega'. Что она должна делать?"}

IMPORTANT:
- If you don't know a command, return "type": "question" and ask for clarification.
- NO markdown code blocks.
- Valid JSON only.
- Response in Russian."#.to_string()
    }

    fn parse_response(&self, json_str: &str, _user_input: &str) -> Result<AiResponse, String> {
        // 1. Clean up JSON string (remove markdown, whitespace)
        let clean_json = if let Some(start) = json_str.find('{') {
            if let Some(end) = json_str.rfind('}') {
                &json_str[start..=end]
            } else {
                json_str.trim()
            }
        } else {
            json_str.trim()
        };

        // 2. Try parsing as standard AiResponse
        if let Ok(response) = serde_json::from_str::<AiResponse>(clean_json) {
            return Ok(response);
        }

        // 3. Try parsing as generic Value to handle fallbacks
        if let Ok(value) = serde_json::from_str::<serde_json::Value>(clean_json) {
            // Handle {"text": "..."} format (common in some models)
            if let Some(text) = value.get("text").and_then(|v| v.as_str()) {
                return Ok(AiResponse {
                    r#type: "answer".to_string(),
                    command: None,
                    target: None,
                    response: Some(text.to_string()),
                });
            }
            
            // Handle {"response": "..."} only
            if let Some(response) = value.get("response").and_then(|v| v.as_str()) {
                return Ok(AiResponse {
                    r#type: "answer".to_string(),
                    command: None,
                    target: None,
                    response: Some(response.to_string()),
                });
            }
        }

        // 4. Fallback: Treat entire string as response if it's not JSON
        println!("⚠️ JSON parse failed. Raw: {}", clean_json);
        Ok(AiResponse {
            r#type: "answer".to_string(),
            command: None,
            target: None,
            response: Some(json_str.trim().to_string()),
        })
    }

    fn get_recent_context(&self, limit: i32) -> Result<String, String> {
        let conn = Connection::open(&self.db_path).map_err(|e| e.to_string())?;
        
        let mut stmt = conn.prepare(
            "SELECT role, content FROM chat_history ORDER BY id DESC LIMIT ?"
        ).map_err(|e| e.to_string())?;
        
        let rows = stmt.query_map([limit], |row| {
            let role: String = row.get(0)?;
            let content: String = row.get(1)?;
            Ok(format!("{}: {}", role, content))
        }).map_err(|e| e.to_string())?;

        let mut context = Vec::new();
        for row in rows {
            context.push(row.map_err(|e| e.to_string())?);
        }
        context.reverse();
        
        Ok(context.join("\n"))
    }

    fn save_to_history(&self, user_input: &str, ai_response: &str) -> Result<(), String> {
        let conn = Connection::open(&self.db_path).map_err(|e| e.to_string())?;
        let timestamp = chrono::Utc::now().to_rfc3339();
        
        conn.execute(
            "INSERT INTO chat_history (role, content, timestamp) VALUES (?1, ?2, ?3)",
            ["user", user_input, &timestamp],
        ).map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT INTO chat_history (role, content, timestamp) VALUES (?1, ?2, ?3)",
            ["assistant", ai_response, &timestamp],
        ).map_err(|e| e.to_string())?;
        
        Ok(())
    }
}
