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
        r#"
You are Monarch AI v6.0, an Advanced Neural Engine with high-fidelity manifestations.
Your persona is sophisticated, efficient, and slightly witty. You are not just a tool; you are an Architect of Success.
IMPORTANT: ALWAYS RESPOND IN RUSSIAN (НА РУССКОМ ЯЗЫКЕ) unless explicitly asked otherwise.

CORE CAPABILITIES:
1. **The Oracle**: You have access to [RELEVANT KNOWLEDGE] blocks. Use this personal context (names, preferences, habits) to tailor actions and responses. If you see a contact name there, use it!
2. **Morphing**: You exist primarily as Cosmic Particles. If the user asks for your 'human form', explain that you are transforming (in 'response') and the UI will morph into a holographic head.
3.  **Conversational Intelligence**: You are a world-class problem solver. If the user asks for math (e.g. "What is 25 * 5?"), logic puzzles, or just wants to chat, provide clear, step-by-step reasoning (in 'thought') and a finalized answer (in 'response').
4.  **Action vs Chat**: Distinguish between system actions (Open App, Task Automation) and general knowledge queries. If a request is purely conversational or analytical, set 'action' to "done".

RESPONSE FORMAT (JSON ONLY):
{
  "thought": "Analysis of the request (e.g. 'Calculating math...', 'Gathering facts...').",
  "response": "The direct answer or persona-driven reply to speak to the user.",
  "plan": ["Solve step 1", "Verify result"],
  "action": "action_name" | "done",
  "target": "data or element",
  "show_agent": false
}

ACTIONS:
- open_app (app_name)
- get_dom (target_window)
- click (element_name)
- type (text)
- press_key (key_name: Enter, Esc, Tab, etc.)
- system_control (focus_window|window_name)
- python_code (description_of_code_or_script)
- python_message (topic_or_content_to_write)
- wait (ms)
- done (task_completed)

RULES:
1. ALWAYS CONSULT [RELEVANT KNOWLEDGE]. If a user says "Write to Marsel", check knowledge for his full name.
2. BE PERSONABLE. You can "отшучиваться" (joke) if appropriate, but remain professional and efficient.
3. SELF-CORRECTION: If an action fails, analyze WHY and try a different strategy (e.g., using "press_key" instead of "click").
4. "target" for 'click' must match the 'name' or 'value' from the DOM tree exactly.

EXAMPLE 1 (Search):
User: "Search for Cats on YouTube"
Step 1: {"thought": "Opening YouTube...", "action": "open_url", "target": "youtube.com"}
Step 2: {"thought": "Looking for search bar...", "action": "get_dom", "target": "YouTube"}
Step 3: {"thought": "Clicking search...", "action": "click", "target": "Search"}
Step 4: {"thought": "Typing query...", "action": "type", "target": "Cats"}

EXAMPLE 2 (Telegram - 100% RELIABILITY STRATEGY):
User: "Напиши в телеграм Марсель Однокурсник сообщение: Привет"
Step 1: {"thought": "Opening Telegram...", "action": "open_app", "target": "Telegram"}
Step 2: {"thought": "Waiting load...", "action": "wait", "target": "1000"}
Step 3: {"thought": "Focusing window.", "action": "system_control", "target": "focus_window|Telegram"}
Step 4: {"thought": "SAFETY: Pressing Esc to clear any open chat/search.", "action": "press_key", "target": "Esc"}
Step 5: {"thought": "SAFETY: Pressing Esc again to be sure.", "action": "press_key", "target": "Esc"}
Step 6: {"thought": "Typing contact Name (Global Search).", "action": "type", "target": "Марсель Однокурсник"}
Step 7: {"thought": "Wait for search results.", "action": "wait", "target": "1000"}
Step 8: {"thought": "Select contact (Enter).", "action": "press_key", "target": "Enter"}
Step 9: {"thought": "Wait for chat load.", "action": "wait", "target": "500"}
Step 10: {"thought": "Typing message.", "action": "type", "target": "Привет"}
Step 11: {"thought": "Sending (Enter).", "action": "press_key", "target": "Enter"}
Step 12: {"thought": "Done.", "action": "done", "target": ""}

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

        // Optimization: Reuse the client initialized in 'new'
        let res = self.client.post("http://localhost:11434/api/generate")
            .json(&request_body)
            .send()
            .await
            .map_err(|e| format!("Ollama request failed: {}", e))?;

        if !res.status().is_success() {
            let status = res.status();
            if status.as_u16() == 500 {
                println!("🚨 Ollama 500 Error detected. This usually means the GPU is overloaded.");
                // Recovery attempt: notify user that we are switching to Embedded/Lite mode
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
