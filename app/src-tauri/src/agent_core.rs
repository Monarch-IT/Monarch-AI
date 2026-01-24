use std::sync::Arc;
use tokio::sync::Mutex;
use crate::local_ai::LocalAI;
use crate::vision_engine::VisionEngine;
use crate::memory::MemorySystem;
use serde_json::json;
use tauri::Emitter; // Ensure we can emit events to frontend

#[derive(Debug, Clone, PartialEq)]
pub enum AgentState {
    Idle,
    Observing,
    Planning,
    Acting,
    Evaluating,
    Done,
}

pub struct AgentCore {
    state: Arc<Mutex<AgentState>>,
    ai: Arc<Mutex<LocalAI>>,
    // vision: Arc<VisionEngine>, // Instantiated on demand for thread safety
    memory: Arc<MemorySystem>,
    python_bridge: Arc<crate::python_bridge::PythonBridge>,
    current_goal: Arc<Mutex<String>>,
    plan: Arc<Mutex<Vec<String>>>,
    cached_knowledge: Arc<Mutex<Option<(String, String)>>>, // (goal, knowledge_str)
}

impl AgentCore {
    pub fn new(ai: Arc<Mutex<LocalAI>>, memory: Arc<MemorySystem>, python_bridge: Arc<crate::python_bridge::PythonBridge>) -> Self {
        Self {
            state: Arc::new(Mutex::new(AgentState::Idle)),
            ai,
            memory,
            python_bridge,
            current_goal: Arc::new(Mutex::new(String::new())),
            plan: Arc::new(Mutex::new(Vec::new())),
            cached_knowledge: Arc::new(Mutex::new(None)),
        }
    }

    pub async fn start_task(&self, app: &tauri::AppHandle, goal: String) {
        println!("🚀 AGENT STARTING TASK: {}", goal);
        *self.current_goal.lock().await = goal.clone();
        
        let _ = app.emit("agent-status", json!({"status": "active", "goal": goal}));
        
        // 1. Check Memory (Future optimization)
        // if let Some(cached_plan) = self.memory.recall(&goal) { ... }

        // 2. Start Autonomous Loop
        self.transition(AgentState::Observing).await;
        self.run_cycle(app).await;
    }

    async fn transition(&self, new_state: AgentState) {
        let mut state = self.state.lock().await;
        *state = new_state;
    }

    async fn fetch_fresh_knowledge(&self, goal: &str, app: &tauri::AppHandle, mut cache: tokio::sync::MutexGuard<'_, Option<(String, String)>>) -> String {
        let mut ctx = String::from("RELEVANT KNOWLEDGE:\n");
        let goal_lower = goal.to_lowercase();
        let mut found_any = false;
        
        if let Ok(results) = crate::oracle::internal_query_knowledge(&goal_lower, app).await {
             for entry in results {
                 if let Some(content) = entry.get("content").and_then(|v| v.as_str()) {
                     let category = entry.get("category").and_then(|v| v.as_str()).unwrap_or("General");
                     println!("🧠 KNOWLEDGE MATCH ({}): {}", category, content);
                     let _ = app.emit("agent-log", json!({"type": "info", "message": format!("🧠 Найдено знание ({}): {}", category, content)}));
                     ctx.push_str(&format!("- [{}] {}\n", category, content));
                     found_any = true;
                 }
             }
        }

        if !found_any {
            ctx.push_str("- No specific personal knowledge found for this request.\n");
        }
        
        *cache = Some((goal.to_string(), ctx.clone()));
        ctx
    }

    async fn run_cycle(&self, app: &tauri::AppHandle) {
        let max_steps = 15;
        let mut steps = 0;
        let mut context_log = String::new();

        while steps < max_steps {
            steps += 1;
            let current_state = self.state.lock().await.clone();

            if current_state == AgentState::Done || current_state == AgentState::Idle {
                break;
            }

            println!("🔄 Agent Cycle Step {}: {:?}", steps, current_state);
            let _ = app.emit("agent-log", json!({"type": "system", "message": format!("Step {}: {:?}", steps, current_state)}));

            match current_state {
                AgentState::Observing => {
                    // 1. OBSERVE
                    let vision_context = {
                        let vision = VisionEngine::new();
                        if let Ok(tree) = vision.get_desktop_tree() {
                             let json_str = serde_json::to_string(&tree).unwrap_or_else(|_| "[]".to_string());
                             if json_str.len() > 8000 {
                                 format!("{}... [TRUNCATED]", &json_str[..8000])
                             } else {
                                 json_str
                             }
                        } else {
                            "Failed to capture screen state.".to_string()
                        }
                    };

                    let goal = self.current_goal.lock().await.clone();
                    // 2. KNOWLEDGE RETRIEVAL (Level 6 Context with Caching)
                    let knowledge_context = {
                        let mut cache = self.cached_knowledge.lock().await;
                        if let Some((cached_goal, cached_str)) = &*cache {
                            if cached_goal == &goal {
                                println!("🧠 KNOWLEDGE CACHE HIT");
                                cached_str.clone()
                            } else {
                                self.fetch_fresh_knowledge(&goal, app, cache).await
                            }
                        } else {
                            self.fetch_fresh_knowledge(&goal, app, cache).await
                        }
                    };

                    let full_context = format!("GOAL: {}\n\n{}\n\nLAST ACTIONS:\n{}\n\nUI TREE:\n{}", goal, knowledge_context, context_log, vision_context);
                    
                    self.transition(AgentState::Planning).await;
                    
                    // 3. PLAN / DECIDE
                    let mut ai = self.ai.lock().await;
                    match ai.ask(app, "Next step?", Some(&full_context)).await {
                        Ok(response) => {
                             let action = response.action.unwrap_or("done".to_string());
                             let target = response.target.unwrap_or_default();
                             let thought = response.thought.unwrap_or_default();
                             
                             let _ = app.emit("agent-log", json!({"type": "thought", "message": thought}));
                             
                             if action == "done" || action == "null" {
                                 println!("✅ Agent decided task is DONE.");
                                 let _ = app.emit("agent-log", json!({"type": "success", "message": "Task Completed."}));
                                 self.transition(AgentState::Done).await;
                                 break;
                             }
                             
                             // 3. ACT
                             self.transition(AgentState::Acting).await;
                             println!("⚡ Agent Acting: {} -> {}", action, target);
                             
                             let app_handle = app.clone(); // Clone for closure if needed or just use reference
                             
                             // INTERCEPT ACTIONS FOR ROBUSTNESS
                             match action.as_str() {
                                 "type" => {
                                     let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Typing: {}", target)}));
                                     crate::input_simulation::InputSimulator::type_text(&target);
                                     context_log.push_str(&format!("Action: type ({}) -> Success: Typed text\n", target));
                                 },
                                 "wait" => {
                                      let ms = target.parse::<u64>().unwrap_or(1000);
                                      let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Waiting {}ms", ms)}));
                                      tokio::time::sleep(std::time::Duration::from_millis(ms)).await;
                                      context_log.push_str(&format!("Action: wait ({}) -> Success\n", ms));
                                  },
                                  "press_key" => {
                                       crate::input_simulation::InputSimulator::press_key(&target);
                                       context_log.push_str(&format!("Action: press_key ({}) -> Success\n", target));
                                  },
                                 "click" => {
                                     let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Clicking: {}", target)}));
                                     // Use local vision scope
                                     let result = {
                                         let vision = VisionEngine::new();
                                         vision.click_element(&target)
                                     };
                                     match result {
                                         Ok(_) => {
                                             context_log.push_str(&format!("Action: click ({}) -> Success\n", target));
                                         }
                                         Err(e) => {
                                             context_log.push_str(&format!("Action: click ({}) -> Failed: {}\n", target, e));
                                             let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Click failed: {}", e)}));
                                         }
                                     }
                                 },
                                 "python_code" => {
                                     let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Generating code: {}", target)}));
                                     match self.python_bridge.think(&target, "code", "").await {
                                         Ok(res) => {
                                             context_log.push_str(&format!("Action: python_code -> Success: {}\n", res.response));
                                             let _ = app.emit("agent-log", json!({"type": "success", "message": "Code generated via Python Cortex"}));
                                         },
                                         Err(e) => {
                                             context_log.push_str(&format!("Action: python_code -> Failed: {}\n", e));
                                             let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Python Brain Error: {}", e)}));
                                         }
                                     }
                                 },
                                 "python_message" => {
                                     let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Composing message: {}", target)}));
                                     match self.python_bridge.think(&target, "message", "").await {
                                         Ok(res) => {
                                             context_log.push_str(&format!("Action: python_message -> Success: {}\n", res.response));
                                             let _ = app.emit("agent-log", json!({"type": "success", "message": "Message composed via Python Cortex"}));
                                         },
                                         Err(e) => {
                                             context_log.push_str(&format!("Action: python_message -> Failed: {}\n", e));
                                             let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Python Brain Error: {}", e)}));
                                         }
                                     }
                                 },
                                 "telegram_message" => {
                                     let parts: Vec<&str> = target.split('|').collect();
                                     if parts.len() >= 2 {
                                         let contact = parts[0];
                                         let text = parts[1..].join("|"); // Support pipes in message
                                         let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Sending TG to {}: {}", contact, text)}));
                                         match crate::system_commands::telegram_send_message(contact, &text) {
                                             Ok(msg) => {
                                                 context_log.push_str(&format!("Action: telegram_message -> Success: {}\n", msg));
                                                 let _ = app.emit("agent-log", json!({"type": "success", "message": "Telegram message sent"})).unwrap_or_default();
                                             },
                                             Err(e) => {
                                                 context_log.push_str(&format!("Action: telegram_message -> Failed: {}\n", e));
                                                 let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Telegram Error: {}", e)})).unwrap_or_default();
                                             }
                                         }
                                     } else {
                                         context_log.push_str("Action: telegram_message -> Failed: Missing | separator\n");
                                     }
                                 },
                                 "python_expert" => {
                                     let _ = app.emit("agent-log", json!({"type": "info", "message": "Consulting OS Expert..."}));
                                     let goal = self.current_goal.lock().await.clone();
                                     match self.python_bridge.analyze(&target, &goal).await {
                                         Ok(res) => {
                                             context_log.push_str(&format!("Action: python_expert -> Advice: {}\n", res.response));
                                             let _ = app.emit("agent-log", json!({"type": "success", "message": "Expert Advice Received"}));
                                         },
                                         Err(e) => {
                                             context_log.push_str(&format!("Action: python_expert -> Failed: {}\n", e));
                                             let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Expert consultation failed: {}", e)}));
                                         }
                                     }
                                 },
                                 _ => {
                                     // Execute via command executor (fallback for open_app etc)
                                     match crate::command_executor::execute(&action, &target).await {
                                         Ok(msg) => {
                                             context_log.push_str(&format!("Action: {} ({}) -> Success: {}\n", action, target, msg));
                                             let _ = app.emit("agent-log", json!({"type": "info", "message": format!("Executed: {}", action)}));
                                         },
                                         Err(e) => {
                                             context_log.push_str(&format!("Action: {} ({}) -> Failed: {}\n", action, target, e));
                                             let _ = app.emit("agent-log", json!({"type": "error", "message": format!("Failed: {}", e)}));
                                         }
                                     }
                                 }
                             }
                             
                             self.transition(AgentState::Observing).await;
                        },
                        Err(e) => {
                            println!("❌ AI Planning Failed: {}", e);
                            break; 
                        }
                    }
                }
                _ => break, // Should only loop on Observing -> Planning -> Acting -> Observing
            }
        }
        
        // Reset state
        self.transition(AgentState::Idle).await;
        let _ = app.emit("agent-status", json!({"status": "idle"}));
    }
}
