pub struct TtsEngine;

impl TtsEngine {
    pub fn new() -> Self {
        println!("🔊 System TTS initialized");
        Self
    }

    pub async fn speak(&self, text: &str) -> Result<(), String> {
        // Always use System TTS
        self.speak_system(text)
    }

    fn speak_system(&self, text: &str) -> Result<(), String> {
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            
            let escaped_text = text.replace("'", "''").replace("\"", "\\\"");
            let ps_command = format!(
                "Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.Speak('{}')",
                escaped_text
            );
            
            // Use spawn instead of output for non-blocking execution
            std::process::Command::new("powershell")
                .args(&["-WindowStyle", "Hidden", "-Command", &ps_command])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .map_err(|e| e.to_string())?;
                
            println!("🔊 System TTS: {}", text);
        }

        Ok(())
    }
}
