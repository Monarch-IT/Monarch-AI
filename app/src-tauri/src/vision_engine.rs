use uiautomation::{UIAutomation, UIElement, UITreeWalker};
use uiautomation::patterns::{UIInvokePattern, UIValuePattern};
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

pub struct VisionEngine {
    automation: UIAutomation,
    walker: UITreeWalker,
}

impl VisionEngine {
    pub fn new() -> Self {
        let automation = UIAutomation::new().expect("Failed to initialize UI Automation");
        let walker = automation.create_tree_walker().expect("Failed to create tree walker");
        Self {
            automation,
            walker,
        }
    }

    pub fn get_window_tree(&self, title_query: &str) -> Result<UiNode, String> {
        let matcher = self.automation.create_matcher()
            .contains_name(title_query)
            .depth(1);
        
        let window = matcher.find_first().map_err(|_| format!("Window '{}' not found", title_query))?;
        // Targeted window: Allow deeper scan (e.g., 5) to see controls
        self.parse_element(&window, 0, 5)
    }

    pub fn get_desktop_tree(&self) -> Result<UiNode, String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        // Optimization: Desktop scan is SHALLOW (depth 1) just to list apps/windows
        // This prevents the "Lag" from scanning 10,000 nodes.
        self.parse_element(&root, 0, 1)
    }

    fn parse_element(&self, element: &UIElement, depth: u32, max_depth: u32) -> Result<UiNode, String> {
        if depth > max_depth { 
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
        let automation_id = element.get_automation_id().unwrap_or_default();
        
        // Get bounding rect if possible
        let rect = if let Ok(r) = element.get_bounding_rectangle() {
            Some((r.get_left() as f64, r.get_top() as f64, (r.get_right() - r.get_left()) as f64, (r.get_bottom() - r.get_top()) as f64))
        } else {
            None
        };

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

        // Recursive child retrieval using TreeWalker (avoids TreeScope version mismatch)
        if let Ok(mut child) = self.walker.get_first_child(element) {
            loop {
                if let Ok(child_node) = self.parse_element(&child, depth + 1, max_depth) {
                    node.children.push(child_node);
                }
                
                match self.walker.get_next_sibling(&child) {
                    Ok(next) => child = next,
                    Err(_) => break,
                }
            }
        }

        Ok(node)
    }

    fn find_by_id(&self, element: &UIElement, id: &str) -> Option<UIElement> {
        if let Ok(eid) = element.get_automation_id() {
            if eid == id {
                return Some(element.clone());
            }
        }
        
        if let Ok(mut child) = self.walker.get_first_child(element) {
            loop {
                if let Some(found) = self.find_by_id(&child, id) {
                    return Some(found);
                }
                
                match self.walker.get_next_sibling(&child) {
                    Ok(next) => child = next,
                    Err(_) => break,
                }
            }
        }
        None
    }

    pub fn click_element(&self, automation_id: &str) -> Result<(), String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        let element = self.find_by_id(&root, automation_id).ok_or("Element not found")?;
        
        if let Ok(invoke) = element.get_pattern::<UIInvokePattern>() {
            invoke.invoke().map_err(|e| e.to_string())
        } else {
            let _ = element.set_focus();
            Err("Element does not support clicking (InvokePattern)".to_string())
        }
    }

    pub fn type_text(&self, automation_id: &str, text: &str) -> Result<(), String> {
        let root = self.automation.get_root_element().map_err(|e| e.to_string())?;
        let element = self.find_by_id(&root, automation_id).ok_or("Element not found")?;
        
        let _ = element.set_focus();
        if let Ok(value_pattern) = element.get_pattern::<UIValuePattern>() {
            value_pattern.set_value(text).map_err(|e| e.to_string())
        } else {
            Err("Element does not support text input (ValuePattern)".to_string())
        }
    }
}
