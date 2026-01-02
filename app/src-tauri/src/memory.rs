use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct AgentEpisode {
    pub id: Option<i64>,
    pub goal_hash: String, // Hash of "open telegram" or similar
    pub steps_json: String,
    pub outcome_score: i32, // 1 = success, -1 = fail
}

pub struct MemorySystem {
    db_path: std::path::PathBuf,
}

impl MemorySystem {
    pub fn new(app_dir: std::path::PathBuf) -> Self {
        let db_path = app_dir.join("monarch_memory.db");
        let conn = Connection::open(&db_path).unwrap();
        
        conn.execute(
            "CREATE TABLE IF NOT EXISTS episodes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                goal_hash TEXT NOT NULL,
                steps_json TEXT NOT NULL,
                outcome_score INTEGER NOT NULL,
                timestamp TEXT DEFAULT CURRENT_TIMESTAMP
            )",
            [],
        ).unwrap();

        Self { db_path }
    }

    pub fn remember(&self, goal: &str, steps: &Vec<String>, success: bool) -> Result<()> {
        let conn = Connection::open(&self.db_path)?;
        let steps_str = serde_json::to_string(steps).unwrap();
        let score = if success { 1 } else { -1 };
        
        // Simple hash (can be improved)
        let hash = format!("{:x}", md5::compute(goal)); 

        conn.execute(
            "INSERT INTO episodes (goal_hash, steps_json, outcome_score) VALUES (?1, ?2, ?3)",
            params![hash, steps_str, score],
        )?;
        println!("🧠 Memory: Stored experience for goal '{}'", goal);
        Ok(())
    }

    pub fn recall(&self, goal: &str) -> Option<Vec<String>> {
        let conn = Connection::open(&self.db_path).ok()?;
        let hash = format!("{:x}", md5::compute(goal));

        let mut stmt = conn.prepare(
            "SELECT steps_json FROM episodes WHERE goal_hash = ?1 AND outcome_score > 0 ORDER BY id DESC LIMIT 1"
        ).ok()?;

        let steps_iter = stmt.query_map(params![hash], |row| {
            let json: String = row.get(0)?;
            Ok(json)
        }).ok()?;

        for steps in steps_iter {
            if let Ok(json_str) = steps {
                if let Ok(vec) = serde_json::from_str(&json_str) {
                    println!("💡 Memory: Recalled strategy for '{}'", goal);
                    return Some(vec);
                }
            }
        }
        None
    }
}
