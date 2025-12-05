use std::process::Command;
use std::os::windows::process::CommandExt;

pub struct TtsEngine {
    rate: i32,
    volume: i32,
}

impl TtsEngine {
    pub fn new() -> Self {
        println!("🔊 Windows SAPI TTS initialized");
        Self {
            rate: 0,      // Нормальная скорость
            volume: 100,  // Максимальная громкость
        }
    }

    pub async fn speak(&self, text: &str) -> Result<(), String> {
        if text.is_empty() {
            return Ok(());
        }

        // Экранируем одинарные кавычки для PowerShell
        let escaped_text = text.replace("'", "''");

        let script = format!(
            r#"Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer

# Выбираем мужской голос (если доступен)
$voices = $synth.GetInstalledVoices()
$maleVoice = $voices | Where-Object {{ $_.VoiceInfo.Gender -eq 'Male' }} | Select-Object -First 1
if ($maleVoice) {{
    $synth.SelectVoice($maleVoice.VoiceInfo.Name)
}}

$synth.Rate = {}
$synth.Volume = {}
$synth.Speak('{}')
"#,
            self.rate, self.volume, escaped_text
        );

        Command::new("powershell")
            .args(&["-NoProfile", "-Command", &script])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .spawn()
            .map_err(|e| format!("Failed to speak: {}", e))?;

        println!("🔊 Speaking: {}", text);
        Ok(())
    }

    pub fn set_rate(&mut self, rate: i32) {
        self.rate = rate.clamp(-10, 10);
    }

    pub fn set_volume(&mut self, volume: i32) {
        self.volume = volume.clamp(0, 100);
    }
}
