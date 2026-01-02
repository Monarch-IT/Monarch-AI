use enigo::{Enigo, Key, Settings, Keyboard, Direction};
use std::thread;
use std::time::Duration;

pub struct InputSimulator;

impl InputSimulator {
    pub fn type_text(text: &str) {
        // Enigo 0.3.0+ requires Settings and returns Result
        if let Ok(mut enigo) = Enigo::new(&Settings::default()) {
            // "text" is the method to type a string in newer versions
            // We can treat it as a sequence.
            let _ = enigo.text(text);
        }
    }

    pub fn press_key(key_name: &str) {
        if let Ok(mut enigo) = Enigo::new(&Settings::default()) {
            let key = match key_name.to_lowercase().as_str() {
                "enter" | "return" => Key::Return,
                "esc" | "escape" => Key::Escape,
                "tab" => Key::Tab,
                _ => return, // Unsupported key
            };
            let _ = enigo.key(key, Direction::Click);
        }
        thread::sleep(Duration::from_millis(150));
    }

    pub fn press_enter() {
        Self::press_key("enter");
    }
}
