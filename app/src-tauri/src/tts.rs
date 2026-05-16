use std::process::Command;
use std::os::windows::process::CommandExt;

pub struct TtsEngine {
    rate: i32,
    volume: i32,
    voice_name: String,
}

impl TtsEngine {
    pub fn new() -> Self {
        // Determine the best available voice on startup
        let voice_name = Self::pick_best_voice().unwrap_or_default();
        println!("🔊 Windows SAPI TTS initialized. Voice: '{}'", voice_name);
        Self {
            rate: 1,       // Чуть быстрее нормального
            volume: 100,   // Максимальная громкость
            voice_name,
        }
    }

    /// Find the best male voice (prefer Russian, then English, then any)
    fn pick_best_voice() -> Option<String> {
        let script = r#"
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }
# Prefer Russian male
$ruMale = $voices | Where-Object { $_.VoiceInfo.Culture -like 'ru*' -and $_.VoiceInfo.Gender -eq 'Male' } | Select-Object -First 1
if ($ruMale) { Write-Output $ruMale.VoiceInfo.Name; exit }
# Prefer any Russian
$ru = $voices | Where-Object { $_.VoiceInfo.Culture -like 'ru*' } | Select-Object -First 1
if ($ru) { Write-Output $ru.VoiceInfo.Name; exit }
# Prefer any male
$male = $voices | Where-Object { $_.VoiceInfo.Gender -eq 'Male' } | Select-Object -First 1
if ($male) { Write-Output $male.VoiceInfo.Name; exit }
# Any voice
$any = $voices | Select-Object -First 1
if ($any) { Write-Output $any.VoiceInfo.Name }
"#;
        let out = Command::new("powershell")
            .args(&["-NoProfile", "-NonInteractive", "-Command", script])
            .creation_flags(0x08000000)
            .output()
            .ok()?;

        let name = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if name.is_empty() { None } else { Some(name) }
    }

    pub async fn speak(&self, text: &str) -> Result<(), String> {
        if text.is_empty() {
            return Ok(());
        }

        // Sanitize text for PowerShell single-quoted string
        let escaped = text
            .replace('\'', "''")
            .replace('\r', " ")
            .replace('\n', " ");

        let voice_select = if self.voice_name.is_empty() {
            // Fallback: pick first male voice at runtime
            r#"
$voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }
$male = $voices | Where-Object { $_.VoiceInfo.Gender -eq 'Male' } | Select-Object -First 1
if ($male) { $synth.SelectVoice($male.VoiceInfo.Name) }
"#.to_string()
        } else {
            format!(
                "$synth.SelectVoice('{}')",
                self.voice_name.replace('\'', "''")
            )
        };

        let script = format!(
            r#"Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
{voice_select}
$synth.Rate = {rate}
$synth.Volume = {volume}
$synth.Speak('{text}')
"#,
            voice_select = voice_select,
            rate = self.rate,
            volume = self.volume,
            text = escaped
        );

        Command::new("powershell")
            .args(&["-NoProfile", "-NonInteractive", "-Command", &script])
            .creation_flags(0x08000000) // CREATE_NO_WINDOW
            .spawn()
            .map_err(|e| format!("Failed to speak: {}", e))?;

        println!("🔊 Speaking: {}", &text[..text.len().min(80)]);
        Ok(())
    }

    /// List all installed voices
    pub fn list_voices() -> Vec<String> {
        let script = r#"
Add-Type -AssemblyName System.Speech
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }
"#;
        let out = Command::new("powershell")
            .args(&["-NoProfile", "-NonInteractive", "-Command", script])
            .creation_flags(0x08000000)
            .output();

        match out {
            Ok(o) => {
                let text = String::from_utf8_lossy(&o.stdout);
                text.lines()
                    .map(|l| l.trim().to_string())
                    .filter(|l| !l.is_empty())
                    .collect()
            }
            Err(_) => vec!["System Default".to_string()],
        }
    }
}
