use crate::cloud_sync::{CloudSync, LearnedCommand};
use chrono::Utc;
use std::collections::HashMap;

pub struct LearningEngine {
    cloud_sync: CloudSync,
    local_cache: HashMap<String, LearnedCommand>,
}

impl LearningEngine {
    pub async fn new() -> Self {
        let cloud_sync = CloudSync::new().await;
        let mut engine = Self {
            cloud_sync,
            local_cache: HashMap::new(),
        };
        
        // Загружаем команды из облака при старте
        if let Ok(commands) = engine.cloud_sync.load_commands().await {
            for cmd in commands {
                engine.local_cache.insert(cmd.trigger.clone(), cmd);
            }
            println!("✅ Loaded {} commands from cloud", engine.local_cache.len());
        }
        
        engine
    }

    pub async fn learn_command(&mut self, trigger: String, command: String, target: String) {
        let learned_cmd = LearnedCommand {
            trigger: trigger.clone(),
            command,
            target,
            success_count: 1,
            last_used: Utc::now().to_rfc3339(),
        };

        // Сохраняем локально
        self.local_cache.insert(trigger.clone(), learned_cmd.clone());

        // Синхронизируем с облаком
        match self.cloud_sync.save_command(learned_cmd).await {
            Ok(_) => println!("✅ Command '{}' saved to cloud", trigger),
            Err(e) => println!("❌ Failed to save command to cloud: {}", e),
        }
    }

    pub fn find_command(&self, trigger: &str) -> Option<&LearnedCommand> {
        let trigger_lower = trigger.to_lowercase();
        
        // 1. Точное совпадение
        if let Some(cmd) = self.local_cache.get(&trigger_lower) {
            return Some(cmd);
        }

        // 2. Нечеткий поиск (Levenshtein)
        let mut best_match: Option<&LearnedCommand> = None;
        let mut min_distance = usize::MAX;
        let threshold = 3; // Максимальное допустимое расстояние

        for (key, cmd) in &self.local_cache {
            let distance = levenshtein(&trigger_lower, key);
            if distance < min_distance && distance <= threshold {
                min_distance = distance;
                best_match = Some(cmd);
            }
        }

        best_match
    }

    pub async fn seed_default_commands(&mut self) {
        let defaults = vec![
            // Громкость (вариации)
            ("включи музыку", "action", "system_control", "play_pause"),
            ("поставь музыку", "action", "system_control", "play_pause"),
            ("музыка", "action", "system_control", "play_pause"),
            ("пауза", "action", "system_control", "play_pause"),
            ("стоп", "action", "system_control", "play_pause"),
            ("дальше", "action", "system_control", "next"),
            ("следующий трек", "action", "system_control", "next"),
            ("назад", "action", "system_control", "previous"),
            ("предыдущий трек", "action", "system_control", "previous"),
            ("громче", "action", "system_control", "volume_up"),
            ("сделай громче", "action", "system_control", "volume_up"),
            ("тише", "action", "system_control", "volume_down"),
            ("сделай тише", "action", "system_control", "volume_down"),
            ("выключи звук", "action", "system_control", "mute"),
            ("включи звук", "action", "system_control", "mute"),
            ("без звука", "action", "system_control", "mute"),
            
            // Громкость (числа) - генерируем основные
            ("громкость 10", "action", "system_control", "volume_10"),
            ("громкость 20", "action", "system_control", "volume_20"),
            ("громкость 30", "action", "system_control", "volume_30"),
            ("громкость 40", "action", "system_control", "volume_40"),
            ("громкость 50", "action", "system_control", "volume_50"),
            ("громкость 60", "action", "system_control", "volume_60"),
            ("громкость 70", "action", "system_control", "volume_70"),
            ("громкость 80", "action", "system_control", "volume_80"),
            ("громкость 90", "action", "system_control", "volume_90"),
            ("громкость 100", "action", "system_control", "volume_100"),
            ("звук на 10", "action", "system_control", "volume_10"),
            ("звук на 30", "action", "system_control", "volume_30"),
            ("звук на 50", "action", "system_control", "volume_50"),
            ("звук на 100", "action", "system_control", "volume_100"),

            // Приложения
            ("открой хром", "action", "open_app", "Google Chrome"),
            ("запусти хром", "action", "open_app", "Google Chrome"),
            ("хром", "action", "open_app", "Google Chrome"),
            ("открой браузер", "action", "open_app", "Google Chrome"),
            ("открой стим", "action", "open_app", "Steam"),
            ("запусти стим", "action", "open_app", "Steam"),
            ("стим", "action", "open_app", "Steam"),
            ("открой дискорд", "action", "open_app", "Discord"),
            ("дискорд", "action", "open_app", "Discord"),
            ("открой телеграм", "action", "open_app", "Telegram"),
            ("телеграм", "action", "open_app", "Telegram"),
            ("телега", "action", "open_app", "Telegram"),
            ("открой блокнот", "action", "open_app", "Notepad"),
            ("блокнот", "action", "open_app", "Notepad"),
            ("калькулятор", "action", "open_app", "Calculator"),
            ("открой калькулятор", "action", "open_app", "Calculator"),
            ("спотифай", "action", "open_app", "Spotify"),
            ("открой спотифай", "action", "open_app", "Spotify"),
            ("код", "action", "open_app", "Visual Studio Code"),
            ("вс код", "action", "open_app", "Visual Studio Code"),
            ("программирование", "action", "open_app", "Visual Studio Code"),

            // Система
            ("выключи компьютер", "action", "system_control", "shutdown"),
            ("выруби комп", "action", "system_control", "shutdown"),
            ("спать", "action", "system_control", "sleep"),
            ("режим сна", "action", "system_control", "sleep"),
            ("перезагрузи", "action", "system_control", "restart"),
            ("рестарт", "action", "system_control", "restart"),
            ("заблокируй", "action", "system_control", "lock"),
            ("лок", "action", "system_control", "lock"),
            ("время", "action", "system_control", "time"),
            ("сколько время", "action", "system_control", "time"),
            ("дата", "action", "system_control", "date"),
            ("какое число", "action", "system_control", "date"),

            // Сайты
            ("ютуб", "action", "open_url", "youtube.com"),
            ("открой ютуб", "action", "open_url", "youtube.com"),
            ("гугл", "action", "open_url", "google.com"),
            ("поиск", "action", "open_url", "google.com"),
            ("гитхаб", "action", "open_url", "github.com"),
        ];

        for (trigger, r#type, cmd, target) in defaults {
            if !self.local_cache.contains_key(trigger) {
                self.learn_command(trigger.to_string(), cmd.to_string(), target.to_string()).await;
            }
        }
    }

    #[allow(dead_code)]
    pub async fn record_success(&mut self, trigger: &str) {
        if let Some(cmd) = self.local_cache.get_mut(trigger) {
            cmd.success_count += 1;
            cmd.last_used = Utc::now().to_rfc3339();
            
            // Синхронизируем обновление
            let _ = self.cloud_sync.save_command(cmd.clone()).await;
        }
    }

    #[allow(dead_code)]
    pub fn get_suggestions(&self, partial: &str) -> Vec<String> {
        self.local_cache
            .keys()
            .filter(|k| k.contains(partial))
            .cloned()
            .collect()
    }
}

fn levenshtein(s1: &str, s2: &str) -> usize {
    let s1_chars: Vec<char> = s1.chars().collect();
    let s2_chars: Vec<char> = s2.chars().collect();
    let len1 = s1_chars.len();
    let len2 = s2_chars.len();

    let mut d = vec![vec![0; len2 + 1]; len1 + 1];

    for i in 0..=len1 {
        d[i][0] = i;
    }
    for j in 0..=len2 {
        d[0][j] = j;
    }

    for i in 1..=len1 {
        for j in 1..=len2 {
            let cost = if s1_chars[i - 1] == s2_chars[j - 1] { 0 } else { 1 };
            d[i][j] = std::cmp::min(
                std::cmp::min(d[i - 1][j] + 1, d[i][j - 1] + 1),
                d[i - 1][j - 1] + cost,
            );
        }
    }

    d[len1][len2]
}
