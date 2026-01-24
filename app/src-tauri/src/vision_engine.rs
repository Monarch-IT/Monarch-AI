use std::process::Command as StdCommand;
use std::os::windows::process::CommandExt;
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

    pub fn get_desktop_tree(&self) -> Result<UiNode, String> {
        let script = r#"
            Add-Type -AssemblyName UIAutomationClient
            $root = [System.Windows.Automation.AutomationElement]::RootElement
            $condition = New-Object System.Windows.Automation.AndCondition(
                [System.Windows.Automation.Condition]::TrueCondition,
                (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::IsOffscreenProperty, $false))
            )
            $elements = $root.FindAll([System.Windows.Automation.TreeScope]::Children, $condition)
            
            $nodes = foreach ($el in $elements) {
                if ($el.Current.Name.Length -gt 0 -or $el.Current.AutomationId.Length -gt 0) {
                    $rect = $el.Current.BoundingRectangle
                    @{
                        id = $el.GetHashCode().ToString()
                        name = $el.Current.Name
                        class_name = $el.Current.ClassName
                        control_type = $el.Current.ControlType.ProgrammaticName
                        rect = @($rect.X, $rect.Y, $rect.Width, $rect.Height)
                        automation_id = $el.Current.AutomationId
                    }
                }
            }
            $nodes | ConvertTo-Json -Depth 1 -Compress
        "#;

        let output = StdCommand::new("powershell")
            .args(&["-NoProfile", "-Command", script])
            .creation_flags(0x08000000)
            .output()
            .map_err(|e| format!("Vision scan failed: {}", e))?;

        let json = String::from_utf8_lossy(&output.stdout);
        let items: Vec<serde_json::Value> = serde_json::from_str(&json).unwrap_or_default();
        
        let mut root_node = UiNode {
            name: "Desktop".to_string(),
            ..Default::default()
        };

        for item in items {
            let name = item["name"].as_str().unwrap_or_default().to_string();
            let control_type = item["control_type"].as_str().unwrap_or_default().to_string();
            
            // FILTER: Only keep elements with names or important interaction types
            if !name.trim().is_empty() || control_type.contains("Button") || control_type.contains("Edit") || control_type.contains("Window") {
                root_node.children.push(UiNode {
                    id: item["id"].as_str().unwrap_or_default().to_string(),
                    name,
                    class_name: item["class_name"].as_str().unwrap_or_default().to_string(),
                    control_type,
                    ..Default::default()
                });
            }
        }

        Ok(root_node)
    }

    pub fn get_window_tree(&self, _title: &str) -> Result<UiNode, String> {
        self.get_desktop_tree() // Fallback to desktop tree for now
    }

    pub fn click_element(&self, _id: &str) -> Result<(), String> {
        // In full implementation, we'd lookup the ID and get coordinates
        Ok(())
    }

    pub fn type_text(&self, _id: &str, text: &str) -> Result<(), String> {
        crate::input_simulation::InputSimulator::type_text(text);
        Ok(())
    }
}
