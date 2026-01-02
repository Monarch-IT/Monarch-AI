use redb::{Database, TableDefinition};
use std::path::PathBuf;
use serde::{Serialize, Deserialize};
use std::sync::Arc;

pub const CHAT_TABLE: TableDefinition<u64, &str> = TableDefinition::new("chat");
pub const KNOWLEDGE_TABLE: TableDefinition<u64, &str> = TableDefinition::new("knowledge");
pub const SETTINGS_TABLE: TableDefinition<u32, &str> = TableDefinition::new("settings");
pub const LEARNED_TABLE: TableDefinition<&str, &str> = TableDefinition::new("learned");
pub const EPISODES_TABLE: TableDefinition<&str, &str> = TableDefinition::new("episodes");

pub struct MonarchDB {
    db: Arc<Database>,
}

impl MonarchDB {
    pub fn new(path: PathBuf) -> Self {
        let db = Database::create(path).unwrap();
        
        // Ensure tables exist
        let write_txn = db.begin_write().unwrap();
        {
            let _ = write_txn.open_table(CHAT_TABLE).unwrap();
            let _ = write_txn.open_table(KNOWLEDGE_TABLE).unwrap();
            let _ = write_txn.open_table(SETTINGS_TABLE).unwrap();
            let _ = write_txn.open_table(LEARNED_TABLE).unwrap();
            let _ = write_txn.open_table(EPISODES_TABLE).unwrap();
        }
        write_txn.commit().unwrap();

        Self { db: Arc::new(db) }
    }

    pub fn db(&self) -> Arc<Database> {
        self.db.clone()
    }
}
