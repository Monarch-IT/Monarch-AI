// MOCKED VISION ENGINE TO PREVENT C-LINKAGE CRASH
use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize, Clone, Default)]
pub struct UiNode {
    pub id: String,
    pub name: String,
    pub class_name: String,
    pub control_type: String,
    pub rect: Option<(f64, f64, f64, f64)>, // x, y, w, h
    pub children: Vec<UiNode>,
    pub automation_id: String,
}

pub struct VisionEngine {}

impl VisionEngine {
    pub fn new() -> Self { Self {} }
    pub fn get_desktop_tree(&self) -> Result<UiNode, String> { Ok(UiNode::default()) }
    pub fn get_window_tree(&self, _title: &str) -> Result<UiNode, String> { Ok(UiNode::default()) }
    pub fn click_element(&self, _id: &str) -> Result<(), String> { Ok(()) }
    pub fn type_text(&self, _id: &str, _text: &str) -> Result<(), String> { Ok(()) }
}
