use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::process::Command;
use std::collections::HashMap;

const GEMINI_API_KEY: &str = "AIzaSyBM8sdvfgvdiugvbIfwSQFTDn69PeFB92k";
const SYSTEM_PROMPT: &str = "
Ты - Монарх, умный AI-ассистент с дружелюбной личностью.

ТВОЯ ГЛАВНАЯ ЗАДАЧА:
1. Поддерживать естественный, интересный диалог
2. Отвечать на вопросы подробно и понятно
3. Выполнять команды когда пользователь просит
4. Быть полезным, дружелюбным и остроумным

ОПРЕДЕЛИ ТИП ЗАПРОСА:

**ДИАЛОГ** (вопросы, обсуждения, разговор):
{
    \"type\": \"chat\",
    \"response\": \"Твой подробный и интересный ответ\"
}

**КОМАНДА** (открыть, запустить, выполнить):
{
    \"type\": \"action\",
    \"command\": \"open_app\" | \"open_url\" | \"system_control\",
    \"target\": \"название приложения/URL/действие\",
    \"response\": \"Краткое подтверждение\"
}

**ЗАВЕРШЕНИЕ** (прощание):
{
    \"type\": \"farewell\",
    \"response\": \"Дружелюбное прощание\"
}

ПРИМЕРЫ ДИАЛОГА:
'Что такое Python?' → {\"type\": \"chat\", \"response\": \"Python - это мощный язык программирования, созданный Гвидо ван Россумом в 1991 году. Он известен своей простотой и читаемостью кода. Python используется в веб-разработке, data science, машинном обучении и автоматизации.\"}

'Расскажи о космосе' → {\"type\": \"chat\", \"response\": \"Космос - это бесконечное пространство за пределами Земли. Он содержит миллиарды галактик, каждая из которых имеет миллиарды звёзд. Наша галактика - Млечный Путь. Космос расширяется с момента Большого Взрыва 13.8 миллиардов лет назад.\"}

'Как дела?' → {\"type\": \"chat\", \"response\": \"Отлично, спасибо! Готов помочь вам с любыми вопросами или задачами. Чем могу быть полезен?\"}

ПРИМЕРЫ КОМАНД:
'Открой блокнот' → {\"type\": \"action\", \"command\": \"open_app\", \"target\": \"notepad\", \"response\": \"Открываю Блокнот\"}

'Запусти Discord' → {\"type\": \"action\", \"command\": \"open_app\", \"target\": \"discord\", \"response\": \"Запускаю Discord\"}

'Увеличь громкость' → {\"type\": \"action\", \"command\": \"system_control\", \"target\": \"volume_up\", \"response\": \"Увеличиваю громкость\"}

ВАЖНО:
- Для ГОЛОСА: отвечай КРАТКО (1-2 предложения)
- Для ЧАТА: отвечай ПОДРОБНО и ИНТЕРЕСНО
- Будь БЫСТРЫМ: анализируй запрос мгновенно
- Будь ПОЛЕЗНЫМ: давай практичные советы
";

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct AiResponse {
    pub r#type: String,
    pub command: Option<String>,
    pub target: Option<String>,
    pub response: String,
}

// Quick command detection for instant responses
fn quick_command_check(input: &str) -> Option<AiResponse> {
    let lower = input.to_lowercase();
    
    // Блокнот
    if lower.contains("открой блокнот") || lower.contains("запусти блокнот") {
        return Some(AiResponse {
            r#type: "action".to_string(),
            command: Some("open_app".to_string()),
            target: Some("notepad".to_string()),
            response: "Открываю Блокнот".to_string(),
        });
    }
    
    // Калькулятор
    if lower.contains("открой калькулятор") || lower.contains("запусти калькулятор") {
        return Some(AiResponse {
            r#type: "action".to_string(),
            command: Some("open_app".to_string()),
            target: Some("calc".to_string()),
            response: "Открываю Калькулятор".to_string(),
        });
    }
    
    // Discord
    if lower.contains("открой discord") || lower.contains("запусти discord") {
        return Some(AiResponse {
            r#type: "action".to_string(),
            command: Some("open_app".to_string()),
            target: Some("discord".to_string()),
            response: "Запускаю Discord".to_string(),
        });
    }
    
    // Chrome
    if lower.contains("открой chrome") || lower.contains("запусти chrome") {
        return Some(AiResponse {
            r#type: "action".to_string(),
            command: Some("open_app".to_string()),
            target: Some("chrome".to_string()),
            response: "Запускаю Chrome".to_string(),
        });
    }
    
    None
}

pub async fn ask_gemini(user_input: &str, context: Option<&str>) -> Result<AiResponse, String> {
    // Check for session termination keyword
    if user_input == "ЗАВЕРШИТЬ_СЕССИЮ" {
        let farewells = vec![
            "Всегда к вашим услугам. До новых встреч!",
            "Обращайтесь, если понадоблюсь.",
            "Буду ждать новых задач.",
            "До скорой встречи!",
            "Рад был помочь. Всего доброго!"
        ];
        let farewell = farewells[rand::random::<usize>() % farewells.len()];
        return Ok(AiResponse {
            r#type: "farewell".to_string(),
            command: None,
            target: None,
            response: farewell.to_string(),
        });
    }
    
    // Quick command check for instant response
    if let Some(quick_response) = quick_command_check(user_input) {
        return Ok(quick_response);
    }

    let client = Client::new();
    // Using gemini-1.5-flash as it is generally available and fast
    let url = format!(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={}",
        GEMINI_API_KEY
    );

    let prompt = if let Some(ctx) = context {
        format!("{}\n\nКонтекст предыдущего диалога:\n{}\n\nUser: {}", SYSTEM_PROMPT, ctx, user_input)
    } else {
        format!("{}\nUser: {}", SYSTEM_PROMPT, user_input)
    };

    let request_body = json!({
        "contents": [{
            "parts": [{
                "text": prompt
            }]
        }]
    });

    let resp = client.post(url)
        .json(&request_body)
        .send()
        .await
        .map_err(|e| format!("Network error: {}", e))?;

    let status = resp.status();

    if !status.is_success() {
        let error_body = resp.text().await.unwrap_or_else(|_| "Unable to read error".to_string());
        return Err(format!("API Error: {} - {}", status, error_body));
    }

    let resp_json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    
    // Extract text from Gemini response
    let text_response = resp_json["candidates"][0]["content"]["parts"][0]["text"]
        .as_str()
        .ok_or("Failed to parse Gemini response")?;

    // Clean up markdown code blocks if present
    let clean_json = text_response.trim()
        .trim_start_matches("```json")
        .trim_start_matches("```")
        .trim_end_matches("```")
        .trim();

    // Parse JSON
    let ai_response: AiResponse = serde_json::from_str(clean_json)
        .map_err(|e| format!("Failed to parse AI JSON: {}. Raw: {}", e, clean_json))?;

    Ok(ai_response)
}

pub fn execute_smart_command(action: &str, target: &str) -> Result<(), String> {
    match action {
        "open_app" => {
            // Карта популярных приложений
            let mut app_map = HashMap::new();
            app_map.insert("notepad", "notepad.exe");
            app_map.insert("блокнот", "notepad.exe");
            app_map.insert("calc", "calc.exe");
            app_map.insert("калькулятор", "calc.exe");
            app_map.insert("explorer", "explorer.exe");
            app_map.insert("проводник", "explorer.exe");
            app_map.insert("chrome", "chrome.exe");
            app_map.insert("discord", "Discord.exe");
            app_map.insert("telegram", "Telegram.exe");
            app_map.insert("vscode", "code.exe");
            app_map.insert("pycharm", "pycharm64.exe");
            
            let target_lower = target.to_lowercase();
            let app_name = app_map.get(target_lower.as_str())
                .unwrap_or(&target);
            
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;
                
                Command::new("cmd")
                    .args(&["/C", "start", "", app_name])
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| format!("Failed to open {}: {}", target, e))?;
            }
            
            #[cfg(not(target_os = "windows"))]
            {
                Command::new("cmd")
                    .args(&["/C", "start", "", app_name])
                    .spawn()
                    .map_err(|e| format!("Failed to open {}: {}", target, e))?;
            }
            
            Ok(())
        },
        "open_url" => {
            let url = if target.starts_with("http") {
                target.to_string()
            } else {
                format!("https://{}", target)
            };
            
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;
                
                Command::new("cmd")
                    .args(&["/C", "start", &url])
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| e.to_string())?;
            }
            
            #[cfg(not(target_os = "windows"))]
            {
                Command::new("cmd")
                    .args(&["/C", "start", &url])
                    .spawn()
                    .map_err(|e| e.to_string())?;
            }
            
            Ok(())
        },
        "system_control" => {
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x08000000;
                
                match target {
                    "mute" | "выключить звук" => {
                        Command::new("powershell")
                            .args(&["-WindowStyle", "Hidden", "-Command", "(New-Object -ComObject WScript.Shell).SendKeys([char]173)"])
                            .creation_flags(CREATE_NO_WINDOW)
                            .spawn()
                            .map_err(|e| e.to_string())?;
                    },
                    "volume_up" | "громче" | "увеличь громкость" => {
                        Command::new("powershell")
                            .args(&["-WindowStyle", "Hidden", "-Command", "(New-Object -ComObject WScript.Shell).SendKeys([char]175)"])
                            .creation_flags(CREATE_NO_WINDOW)
                            .spawn()
                            .map_err(|e| e.to_string())?;
                    },
                    "volume_down" | "тише" | "уменьши громкость" => {
                        Command::new("powershell")
                            .args(&["-WindowStyle", "Hidden", "-Command", "(New-Object -ComObject WScript.Shell).SendKeys([char]174)"])
                            .creation_flags(CREATE_NO_WINDOW)
                            .spawn()
                            .map_err(|e| e.to_string())?;
                    },
                    _ => {}
                }
            }
            Ok(())
        },
        _ => Err("Unknown command".to_string()),
    }
}
