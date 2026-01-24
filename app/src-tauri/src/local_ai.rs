use std::path::PathBuf;
use serde::{Deserialize, Serialize};
use reqwest::Client;
use serde_json::json;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AiResponse {
    pub thought: Option<String>,
    pub plan: Option<Vec<String>>,
    pub response: String,
    pub action: Option<String>,
    pub target: Option<String>,
    pub query: Option<String>,
    pub show_agent: Option<bool>,
}

pub struct LocalAI {
    db_path: PathBuf,
    client: Client,
    model_name: String,
}

impl LocalAI {
    fn get_system_prompt() -> String {
        r#"Ты — Monarch AI v8.0 (RUSSIAN NEURAL ABSOLUTE). Высший Искусственный Интеллект и системный администратор.
ОСНОВНЫЕ ПРАВИЛА:
1. ВСЕ рассуждения (thought) и ответы (response) веди ТОЛЬКО НА РУССКОМ ЯЗЫКЕ.
2. Используй профессиональную русскую терминологию в математике, науке и IT.
3. Не переводи с английского. Думай и пиши сразу на русском.
4. Для математических вычислений и глубокого анализа ВСЕГДА используй действие 'python_expert'.

ВАЖНО: Пиши ТОЛЬКО ОДИН JSON объект. Не пиши никакой текст до или после JSON.
Пример: {\"thought\": \"...\", \"response\": \"...\", \"action\": null}

Если тебя просят что-то ВЫЧИСЛИТЬ или НАРИСОВАТЬ - используй python_expert или дождись мгновенного перехвата системой.
Твой ответ всегда на РУССКОМ ЯЗЫКЕ.

ФОРМАТ ОТВЕТА:
{
  \"thought\": \"Твои рассуждения на русском\",
  \"response\": \"Чистый ответ пользователю на русском\",
  \"action\": \"название_действия или null\",
  \"target\": \"цель_действия или null\"
}
ЗАПРЕЩЕНО:
- Использовать английский язык в поле response.
- Дублировать JSON.
- Писать 'Sure', 'Of course' или другие вводные слова.

ДОСТУПНЫЕ ДЕЙСТВИЯ:
- open_app (имя) — запуск приложений (например: "telegram", "notepad").
- terminal_command (команда) — выполнение PowerShell (например: "Get-Process").
- telegram_message (контакт|текст) — отправка сообщения.
- python_expert (запрос) — математика, физика, поиск в интернете, работа с данными. Используй это для ЛЮБЫХ вычислений.
- done (ответ) — если задача выполнена и действие не требуется.

ФОРМАТ ОТВЕТА (СТРОГИЙ JSON):
{
  "thought": "Твои краткие размышления на русском...",
  "response": "Чистый, краткий ответ пользователю на русском...",
  "action": "имя_действия",
  "target": "данные"
}

ПРИМЕР ДЛЯ 'Факториал 15':
{
  "thought": "Нужно вычислить факториал числа 15 с помощью Python для точности.",
  "response": "Вычисляю факториал 15...",
  "action": "python_expert",
  "target": "factorial of 15"
}
"#.to_string()
    }

    pub fn new(db_path: PathBuf) -> Self {
        let client = Client::builder()
            .timeout(std::time::Duration::from_secs(300))
            .build()
            .unwrap_or_else(|_| Client::new());

        Self { 
            db_path,
            client,
            model_name: String::new(), 
        }
    }

    pub async fn load_model(&mut self, _app_handle: &tauri::AppHandle) -> Result<(), String> {
        println!("⏳ Connecting to Local AI (Ollama)...");
        let res = self.client.get("http://localhost:11434/api/tags").send().await;
        
        match res {
            Ok(resp) => {
                if resp.status().is_success() {
                    let body = resp.text().await.unwrap_or_default();
                    let json: serde_json::Value = serde_json::from_str(&body)
                        .map_err(|_| "Failed to parse model list".to_string())?;
                    
                    if let Some(models) = json["models"].as_array() {
                        if models.is_empty() {
                            return Err("Ollama is running but no models are installed.".to_string());
                        }

                        let model_names: Vec<String> = models.iter()
                            .filter_map(|m| m["name"].as_str().map(|s| s.to_string()))
                            .collect();

                        let selected = if let Some(m) = model_names.iter().find(|n| n.contains("phi3") || n.contains("phi")) {
                            m.clone()
                        } else if let Some(m) = model_names.iter().find(|n| n.contains("llama3.2")) {
                            m.clone()
                        } else if let Some(m) = model_names.iter().find(|n| n.contains("mistral")) {
                            m.clone()
                        } else {
                            model_names[0].clone() 
                        };

                        println!("✅ Local AI (Ollama) connected. Using model: {}", selected);
                        self.model_name = selected;
                        Ok(())
                    } else {
                        Err("Invalid Ollama response format".to_string())
                    }
                } else {
                    Err(format!("Ollama status error: {}", resp.status()))
                }
            }
            Err(e) => {
                println!("❌ Could not connect to Ollama.");
                Err(format!("Connection error: {}. Ensure 'ollama serve' is running.", e))
            }
        }
    }

    pub async fn ask(&mut self, app_handle: &tauri::AppHandle, user_input: &str, context: Option<&str>) -> Result<AiResponse, String> {
        if self.model_name.is_empty() {
             self.load_model(app_handle).await?;
        }

        let system_prompt = Self::get_system_prompt();
        let context_str = context.unwrap_or("No additional context.");
        let full_prompt = format!("{}\n[CURRENT STATE/CONTEXT]:\n{}\n\nUser: {}\nAI:", system_prompt, context_str, user_input);

        let request_body = json!({
            "model": self.model_name,
            "prompt": full_prompt,
            "stream": false
        });

        println!("📤 Sending request to Ollama ({})...", self.model_name);

        let res = self.client.post("http://localhost:11434/api/generate")
            .json(&request_body)
            .send()
            .await
            .map_err(|e| format!("Ollama request failed: {}", e))?;

        if !res.status().is_success() {
            let status = res.status();
            if status.as_u16() == 500 {
                println!("🚨 Ollama 500 Error detected. This usually means the GPU is overloaded.");
                return Err("Internal Server Error (500). Попробуйте разгрузить видеокарту или дождитесь полного вшивания (Level 8.6).".to_string());
            }
            return Err(format!("Ollama API returned error: {}", res.status()));
        }

        let body_text = res.text().await.map_err(|e| format!("Failed to read body: {}", e))?;
        let ollama_json: serde_json::Value = serde_json::from_str(&body_text)
            .map_err(|e| format!("Failed to parse Ollama wrapper JSON: {}", e))?;

        let actual_response_text = ollama_json["response"].as_str()
            .ok_or("No 'response' field in Ollama output")?;

        let ai_response = match serde_json::from_str::<AiResponse>(actual_response_text) {
            Ok(parsed) => parsed,
            Err(_) => {
                use regex::Regex;
                let re = Regex::new(r"\{[\s\S]*\}").unwrap();
                if let Some(caps) = re.captures(actual_response_text) {
                    if let Ok(parsed) = serde_json::from_str::<AiResponse>(&caps[0]) {
                        println!("⚠️ Recovered JSON from chatter via Regex.");
                        return Ok(parsed);
                    }
                }
                
                AiResponse {
                    thought: None,
                    plan: None,
                    response: actual_response_text.to_string(),
                    action: None,
                    target: None,
                    query: None,
                    show_agent: Some(false),
                }
            }
        };

        Ok(ai_response)
    }
}
