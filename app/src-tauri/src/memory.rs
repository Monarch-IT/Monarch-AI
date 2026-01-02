use serde::{Deserialize, Serialize};
use crate::db_util::{EPISODES_TABLE};
use redb::ReadableTable;
use std::sync::Arc;
use redb::Database;

#[derive(Debug, Serialize, Deserialize)]
pub struct AgentEpisode {
    pub id: Option<u64>,
    pub goal_hash: String,
    pub steps_json: String,
    pub outcome_score: i32,
    pub timestamp: String,
}

pub struct MemorySystem {
    db: Arc<Database>,
}

impl MemorySystem {
    pub fn new(db: Arc<Database>) -> Self {
        Self { db }
    }

    pub fn remember(&self, goal: &str, steps: &Vec<String>, success: bool) -> Result<(), String> {
        let steps_str = serde_json::to_string(steps).map_err(|e| e.to_string())?;
        let score = if success { 1 } else { -1 };
        let hash = format!("{:x}", md5::compute(goal)); 
        let timestamp = chrono::Utc::now().to_rfc3339();

        let episode = AgentEpisode {
            id: Some(chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0) as u64),
            goal_hash: hash.clone(),
            steps_json: steps_str,
            outcome_score: score,
            timestamp,
        };
        let json = serde_json::to_string(&episode).map_err(|e| e.to_string())?;

        let write_txn = self.db.begin_write().map_err(|e| e.to_string())?;
        {
            let mut table = write_txn.open_table(EPISODES_TABLE).map_err(|e| e.to_string())?;
            table.insert(hash.as_str(), json.as_str()).map_err(|e| e.to_string())?;
        }
        write_txn.commit().map_err(|e| e.to_string())?;

        println!("🧠 Memory: Stored experience for goal '{}'", goal);
        Ok(())
    }

    pub fn recall(&self, goal: &str) -> Option<Vec<String>> {
        let hash = format!("{:x}", md5::compute(goal));
        let read_txn = self.db.begin_read().ok()?;
        let table = read_txn.open_table(EPISODES_TABLE).ok()?;
        
        if let Ok(Some(json_val)) = table.get(hash.as_str()) {
            if let Ok(episode) = serde_json::from_str::<AgentEpisode>(json_val.value()) {
                if episode.outcome_score > 0 {
                    if let Ok(vec) = serde_json::from_str(&episode.steps_json) {
                        println!("💡 Memory: Recalled strategy for '{}'", goal);
                        return Some(vec);
                    }
                }
            }
        }
        None
    }
}
