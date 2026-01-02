use serde_json::{json, Value};
use std::error::Error;
use reqwest::Client;

const CORTEX_URL: &str = "http://127.0.0.1:11435";

pub struct NeuralBridge {
    client: Client,
}

impl NeuralBridge {
    pub fn new() -> Self {
        Self {
            client: Client::new(),
        }
    }

    pub async fn check_health(&self) -> bool {
        match self.client.get(format!("{}/health", CORTEX_URL)).send().await {
            Ok(resp) => resp.status().is_success(),
            Err(_) => false,
        }
    }

    pub async fn generate_literary(&self, prompt: &str) -> Result<String, Box<dyn Error>> {
        let res = self.client.post(format!("{}/imaginarium/literary", CORTEX_URL))
            .json(&json!({"prompt": prompt}))
            .send()
            .await?;
        
        let json: Value = res.json().await?;
        Ok(json["response"].as_str().unwrap_or_default().to_string())
    }

    pub async fn solve_math(&self, problem: &str) -> Result<String, Box<dyn Error>> {
        let res = self.client.post(format!("{}/logic/math", CORTEX_URL))
            .json(&json!({"problem": problem}))
            .send()
            .await?;
        
        let json: Value = res.json().await?;
        Ok(json["solution"].as_str().unwrap_or_default().to_string())
    }
}
