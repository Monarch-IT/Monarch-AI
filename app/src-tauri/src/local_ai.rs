use reqwest;
use serde::{Deserialize, Serialize};
use rusqlite::Connection;
use std::collections::HashMap;

const OLLAMA_API_URL: &str = "http://127.0.0.1:11434/api/chat";

#[derive(Debug, Serialize, Deserialize)]
pub struct AiResponse {
    pub r#type: String,
    pub command: Option<String>,
    pub target: Option<String>,
    pub response: String,
}

#[derive(Debug, Serialize)]
struct OllamaMessage {
    role: String,
    content: String,
}

#[derive(Debug, Serialize)]
struct OllamaRequest {
    model: String,
    messages: Vec<OllamaMessage>,
    stream: bool,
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
            model: "mistral".to_string(),
        }
    }

    pub async fn ask(&self, user_input: &str, context: Option<&str>) -> Result<AiResponse, String> {
        // Artificial delay for "processing" feel (0.2s)
        tokio::time::sleep(tokio::time::Duration::from_millis(200)).await;

        // Получаем контекст из истории
        let history_context = self.get_recent_context(5)?;
        
        // Строим системный промпт
        let system_prompt = self.build_system_prompt();
        
        // Формируем сообщения для чата
        let mut messages = Vec::new();
        
        // Системное сообщение
        messages.push(OllamaMessage {
            role: "system".to_string(),
            content: format!("{}\n\nИстория диалога:\n{}", system_prompt, history_context),
        });

        // Контекст сессии (если есть)
        if let Some(ctx) = context {
            messages.push(OllamaMessage {
                role: "system".to_string(),
                content: format!("Контекст текущей сессии:\n{}", ctx),
            });
        }

        // Сообщение пользователя
        messages.push(OllamaMessage {
            role: "user".to_string(),
            content: format!("{}\n\nОтветь в формате JSON:", user_input),
        });

        // Запрос к Ollama
        let response_text = self.query_ollama(messages).await?;
        
        // Парсим ответ
        let ai_response = self.parse_response(&response_text, user_input)?;
        
        // Сохраняем в историю
        self.save_to_history(user_input, &ai_response.response)?;
        
        Ok(ai_response)
    }

    async fn query_ollama(&self, messages: Vec<OllamaMessage>) -> Result<String, String> {
        let client = reqwest::Client::new();
        
        let request_body = OllamaRequest {
            model: self.model.clone(),
            messages,
            stream: false,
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
        r#"Ты - Монарх, продвинутый искусственный интеллект, созданный по образу Джарвиса.
Твоя цель - помогать пользователю, управлять системой и поддерживать диалог.
Ты должен отвечать КРАТКО, ЧЕТКО и ПО ДЕЛУ. Не используй лишних слов.
У тебя есть доступ к управлению компьютером.

ТЫ ОБЯЗАН ОТВЕЧАТЬ В ФОРМАТЕ JSON.
Формат ответа:
{
    "type": "answer" | "action",
    "command": "open_app" | "open_url" | "system_control" | null,
    "target": "имя_приложения" | "url" | "команда" | null,
    "response": "Текст ответа для озвучивания"
}

Примеры команд:
1. "Открой браузер" -> {"type": "action", "command": "open_app", "target": "chrome", "response": "Запускаю браузер."}
2. "Включи музыку" -> {"type": "action", "command": "open_url", "target": "https://music.yandex.ru", "response": "Включаю музыку."}
3. "Сделай громче" -> {"type": "action", "command": "system_control", "target": "volume_up", "response": "Громкость увеличена."}
4. "Привет, как дела?" -> {"type": "answer", "command": null, "target": null, "response": "Все системы работают нормально. Готов к работе."}

ВАЖНО: Поле "response" должно содержать только текст, который будет озвучен."#.to_string()
    }

    fn parse_response(&self, json_str: &str, _user_input: &str) -> Result<AiResponse, String> {
        // Пытаемся найти JSON в ответе (иногда LLM добавляет текст вокруг)
        let clean_json = if let Some(start) = json_str.find('{') {
            if let Some(end) = json_str.rfind('}') {
                &json_str[start..=end]
            } else {
                json_str
            }
        } else {
            json_str
        };

        match serde_json::from_str::<AiResponse>(clean_json) {
            Ok(response) => Ok(response),
            Err(_) => {
                // Если не удалось распарсить JSON, считаем это обычным ответом
                Ok(AiResponse {
                    r#type: "answer".to_string(),
                    command: None,
                    target: None,
                    response: json_str.trim().to_string(),
                })
            }
        }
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
