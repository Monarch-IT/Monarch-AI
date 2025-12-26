use uiautomation::{UIAutomation, UIElement, TreeScope};
use serde::{Serialize, Deserialize};

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct UiNode {
    pub id: String,
    pub name: String,
    pub class_name: String,
    pub control_type: String,
    pub rect: Option<(f64, f64, f64, f64)>, // x, y, w, h
    pub children: Vec<UiNode>,
    pub automation_id: String,
}

pub struct VisionEngine {
    automation: UIAutomation,
}

impl VisionEngine {
    pub fn new() -> Self {
        Self {
            automation: UIAutomation::new().expect("Failed to initialize UI Automation"),
        }
    }

    pub fn get_window_tree(&self, title_query: &str) -> Result<UiNode, String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        
        // Find specific window to reduce noise
        let matcher = self.automation.create_matcher()
            .contains_name(title_query)
            .depth(1);
        
        let window = matcher.find_first(&root).map_err(|_| format!("Window '{}' not found", title_query))?;
        self.parse_element(&window, 0)
    }

    pub fn get_desktop_tree(&self) -> Result<UiNode, String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        self.parse_element(&root, 0)
    }

    fn parse_element(&self, element: &UIElement, depth: u32) -> Result<UiNode, String> {
        if depth > 8 { // Slightly less depth for speed
            return Ok(UiNode {
                id: "limit".to_string(),
                name: "...".to_string(),
                class_name: "".to_string(),
                control_type: "".to_string(),
                rect: None,
                children: vec![],
                automation_id: "".to_string(),
            });
        }

        let name = element.get_name().unwrap_or_default();
        let class_name = element.get_classname().unwrap_or_default();
        let control_type = element.get_control_type().map(|t| format!("{:?}", t)).unwrap_or_default();
        let rect_raw = element.get_bounding_rectangle().ok();
        let rect = rect_raw.map(|r| (r.left as f64, r.top as f64, (r.right - r.left) as f64, (r.bottom - r.top) as f64));
        let automation_id = element.get_automation_id().unwrap_or_default();
        
        // Generate a pseudo-unique ID for the session
        let id = format!("{}-{}-{}", automation_id, name, class_name);

        let mut node = UiNode {
            id,
            name,
            class_name,
            control_type,
            rect,
            children: vec![],
            automation_id,
        };

        if let Ok(children) = element.get_children() {
            for child in children {
                // Skip non-visible or irrelevant elements to save RAM/Time
                if let Ok(child_node) = self.parse_element(&child, depth + 1) {
                    node.children.push(child_node);
                }
            }
        }

        Ok(node)
    }

    pub fn click_element(&self, automation_id: &str) -> Result<(), String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        let matcher = self.automation.create_matcher().automation_id(automation_id);
        let element = matcher.find_first(&root).map_err(|_| "Element not found".to_string())?;
        
        element.click().map_err(|e| e.to_string())
    }

    pub fn type_text(&self, automation_id: &str, text: &str) -> Result<(), String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        let matcher = self.automation.create_matcher().automation_id(automation_id);
        let element = matcher.find_first(&root).map_err(|_| "Element not found".to_string())?;
        
        element.set_focus().map_err(|e| e.to_string())?;
        // Use send_keys fallback if native set_value fails
        if let Err(_) = element.set_value(text) {
             // In a real scenario, we might use a keyboard simulation utility here
             return Err("Native input failed, need simulation fallback".to_string());
        }
        Ok(())
    }
}
