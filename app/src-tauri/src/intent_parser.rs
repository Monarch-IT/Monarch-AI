// Intent Parser - Keyword-based intent detection for Monarch AI
// This module provides fast, deterministic command recognition without relying on AI

use lazy_static::lazy_static;
use regex::Regex;

#[derive(Debug, Clone, PartialEq)]
pub enum VolumeAction {
    Up,
    Down,
    Mute,
    Set(u32),
}

#[derive(Debug, Clone, PartialEq)]
pub enum SystemAction {
    Shutdown,
    Restart,
    Sleep,
    Lock,
    Time,
    Date,
}

#[derive(Debug, Clone, PartialEq)]
pub enum OfficeAction {
    CreateWord(String),
    CreateExcel(String),
    CreatePowerPoint(String),
    OpenTemplate(String),
}

#[derive(Debug, Clone, PartialEq)]
pub enum MediaAction {
    PlayPause,
    Next,
    Previous,
}

#[derive(Debug, Clone, PartialEq)]
pub enum Intent {
    Volume(VolumeAction),
    App(String),
    System(SystemAction),
    Office(OfficeAction),
    Media(MediaAction),
    Web(String),
    File(String, String), // (action, path)
    Search(String),

    Brightness(u32),
    Chat(String),
    Telegram(String), // New: Telegram messaging
    ActivateWorkMode,
    Agent(String), // New: Agent command intent
    Transform(String), // New: Transform command (human/cosmic)
    Academic(String), // New: Scientific/Academic queries
    GenerateImage(String), // New: Instant image generation
    Unknown,
}

lazy_static! {
    // Volume keywords
    static ref VOLUME_UP_KEYWORDS: Vec<&'static str> = vec![
        "громче", "погромче", "прибавь звук", "увеличь звук", "сделай громче",
        "повысь громкость", "добавь звук", "volume up", "louder"
    ];

    static ref VOLUME_DOWN_KEYWORDS: Vec<&'static str> = vec![
        "тише", "потише", "убавь звук", "уменьши звук", "сделай тише",
        "понизь громкость", "volume down", "quieter"
    ];

    static ref VOLUME_MUTE_KEYWORDS: Vec<&'static str> = vec![
        "без звука", "выключи звук", "замьють", "mute", "включи звук"
    ];

    // App keywords
    static ref APP_OPEN_KEYWORDS: Vec<&'static str> = vec![
        "открой", "запусти", "включи", "покажи", "открыть", "запустить",
        "open", "launch", "start", "run"
    ];

    // System keywords
    static ref SHUTDOWN_KEYWORDS: Vec<&'static str> = vec![
        "выключи компьютер", "выруби комп", "выключи пк", "shutdown",
        "выключение", "отключи компьютер"
    ];

    static ref RESTART_KEYWORDS: Vec<&'static str> = vec![
        "перезагрузи", "рестарт", "перезапусти", "restart", "reboot"
    ];

    static ref SLEEP_KEYWORDS: Vec<&'static str> = vec![
        "спать", "режим сна", "sleep", "засыпай", "спящий режим"
    ];

    static ref LOCK_KEYWORDS: Vec<&'static str> = vec![
        "заблокируй", "лок", "lock", "блокировка"
    ];

    // Media keywords
    static ref PLAY_PAUSE_KEYWORDS: Vec<&'static str> = vec![
        "пауза", "плей", "воспроизведи", "останови", "play", "pause", "стоп"
    ];

    static ref NEXT_TRACK_KEYWORDS: Vec<&'static str> = vec![
        "дальше", "следующий", "следующий трек", "next", "skip"
    ];

    static ref PREV_TRACK_KEYWORDS: Vec<&'static str> = vec![
        "назад", "предыдущий", "предыдущий трек", "previous", "back"
    ];

    // Office keywords
    static ref WORD_KEYWORDS: Vec<&'static str> = vec![
        "ворд", "word", "документ", "текстовый документ", "doc"
    ];

    static ref EXCEL_KEYWORDS: Vec<&'static str> = vec![
        "эксель", "excel", "таблица", "таблицу", "spreadsheet"
    ];

    static ref POWERPOINT_KEYWORDS: Vec<&'static str> = vec![
        "презентация", "powerpoint", "слайды", "ppt"
    ];



    // Web keywords
    static ref WEB_KEYWORDS: Vec<&'static str> = vec![
        "ютуб", "youtube", "гугл", "google", "гитхаб", "github"
    ];

    // Number extraction regex
    static ref NUMBER_REGEX: Regex = Regex::new(r"\d+").unwrap();

    // Greeting keywords
    static ref GREETING_KEYWORDS: Vec<&'static str> = vec![
        "привет", "здравствуй", "добрый день", "доброе утро", "добрый вечер",
        "хэллоу", "ку", "здарова", "хай", "hello", "hi", "hey"
    ];

    static ref WORK_MODE_KEYWORDS: Vec<&'static str> = vec![
        "режим работы", "активируй работу", "запусти работу", "рабочий режим", "work mode",
        "монарх работа", "монарх, работа", "монарх работай", "монарх, работай",
        "monarch work", "activate work mode",
        "работа", "work" // Robust catch-all
    ];

    static ref HUMAN_FORM_KEYWORDS: Vec<&'static str> = vec![
        "прими человеческий облик", "стань человеком", "превратись в человека", "человеческий облик", "human form", "become human", "face on", "face"
    ];

    static ref COSMIC_FORM_KEYWORDS: Vec<&'static str> = vec![
        "вернись в космос", "космическая форма", "стань шаром", "cosmic form", "become cosmic", "face off", "sphere"
    ];

    static ref NORMAL_FORM_KEYWORDS: Vec<&'static str> = vec![
        "обычный облик", "прими обычный облик", "вернись в норму", "обычный вид", "normal form", "reset"
    ];
}

pub struct IntentParser;

impl IntentParser {
    pub fn levenshtein_distance(s1: &str, s2: &str) -> usize {
        let v1: Vec<char> = s1.chars().collect();
        let v2: Vec<char> = s2.chars().collect();
        let n1 = v1.len();
        let n2 = v2.len();

        let mut matrix = vec![vec![0; n2 + 1]; n1 + 1];

        for i in 0..=n1 { matrix[i][0] = i; }
        for j in 0..=n2 { matrix[0][j] = j; }

        for i in 1..=n1 {
            for j in 1..=n2 {
                let cost = if v1[i - 1] == v2[j - 1] { 0 } else { 1 };
                matrix[i][j] = std::cmp::min(
                    matrix[i - 1][j] + 1,
                    std::cmp::min(matrix[i][j - 1] + 1, matrix[i - 1][j - 1] + cost),
                );
            }
        }
        matrix[n1][n2]
    }

    fn fuzzy_match(input: &str, keywords: &[&str]) -> bool {
        let input_words: Vec<&str> = input.split_whitespace().collect();
        
        for &kw in keywords {
            if input.contains(kw) { return true; }
            
            // Check individual words
            for word in &input_words {
                let len_diff = (word.len() as isize - kw.len() as isize).abs();
                if len_diff > 2 { continue; } 

                let dist = Self::levenshtein_distance(word, kw);
                // Human-level tolerance: ~30% of length
                let threshold = std::cmp::max(1, kw.len() / 3);
                if dist <= threshold && word.len() > 3 { return true; }
            }
        }
        false
    }

    pub fn parse(input: &str) -> Intent {
        let input_lower = input.to_lowercase();
        let input_lower = input_lower.trim();

        // Strip punctuation and wake words to be extra safe
        let mut input_str = input_lower
            .chars()
            .filter(|c| !c.is_ascii_punctuation() || "+-*/^=".contains(*c))
            .collect::<String>();
        input_str = input_str.trim().to_string();
        let input_lower = input_str.as_str();

        // QUICK MATH CHECK (Absolute Priority)
        let math_keywords = vec!["сколько", "посчитай", "реши", "ответ", "факториал", "корень", "степень"];
        let has_math_op = input_lower.chars().any(|c| "+-*/^=".contains(c));
        
        if has_math_op || Self::matches_any(input_lower, &math_keywords) {
             return Intent::Academic(input_lower.to_string());
        }

        // QUICK IMAGE CHECK
        let draw_keywords = vec!["нарисуй", "сгенерируй", "изобрази", "начерти", "картинка", "изображение", "рисунок", "draw", "generate image"];
        if Self::fuzzy_match(input_lower, &draw_keywords) {
            return Intent::GenerateImage(input_lower.to_string());
        }

        // PRIORITY 1: Check for explicit agent commands FIRST
        let auto_triggers = vec!["создай", "найди", "напиши", "удали", "покажи", "отправь", "send", "write", "create", "find", "show"];
        for trigger in auto_triggers.iter() {
            if input_lower.starts_with(trigger) {
                return Intent::Agent(input_lower.to_string());
            }
        }
        
        // ACADEMIC/SCIENTIFIC KEYWORDS
        let academic_keywords = vec!["реши", "посчитай", "физика", "математика", "тезис", "статья", "формула", "solve", "calculate", "physics", "math", "thesis", "abstract",
            "литература", "история", "биология", "химия", "география", "экономика",
            "literature", "history", "biology", "chemistry", "geography", "economics"];
        if Self::matches_any(input_lower, &academic_keywords) {
            return Intent::Academic(input_lower.to_string());
        }

        // 1. Check for volume with number first (громкость 50)
        if let Some(level) = Self::extract_volume_level(&input_lower) {
            return Intent::Volume(VolumeAction::Set(level));
        }

        // 2. Check for brightness with number (яркость 50)
        if let Some(level) = Self::extract_brightness_level(&input_lower) {
            return Intent::Brightness(level);
        }

        // 3. Volume up/down/mute
        if Self::matches_any(&input_lower, &VOLUME_UP_KEYWORDS) {
            return Intent::Volume(VolumeAction::Up);
        }
        if Self::matches_any(&input_lower, &VOLUME_DOWN_KEYWORDS) {
            return Intent::Volume(VolumeAction::Down);
        }
        if Self::matches_any(&input_lower, &VOLUME_MUTE_KEYWORDS) {
            return Intent::Volume(VolumeAction::Mute);
        }

        // 4. System commands
        if Self::matches_any(&input_lower, &SHUTDOWN_KEYWORDS) {
            return Intent::System(SystemAction::Shutdown);
        }
        if Self::matches_any(&input_lower, &RESTART_KEYWORDS) {
            return Intent::System(SystemAction::Restart);
        }
        if Self::matches_any(&input_lower, &SLEEP_KEYWORDS) {
            return Intent::System(SystemAction::Sleep);
        }
        if Self::matches_any(&input_lower, &LOCK_KEYWORDS) {
            return Intent::System(SystemAction::Lock);
        }
        if input_lower.contains("время") || input_lower.contains("сколько время") {
            return Intent::System(SystemAction::Time);
        }
        if input_lower.contains("дата") || input_lower.contains("какое число") {
            return Intent::System(SystemAction::Date);
        }

        // 5. Media controls
        if Self::matches_any(&input_lower, &PLAY_PAUSE_KEYWORDS) {
            return Intent::Media(MediaAction::PlayPause);
        }

        // 5. Media controls
        if Self::matches_any(&input_lower, &PLAY_PAUSE_KEYWORDS) {
            return Intent::Media(MediaAction::PlayPause);
        }

        // MOVED FAST PATH TO END TO PREVENT PREMATURE CAPTURE

        // 6. Greetings / Simple Chat (Fast Path < 0.1s)
        if Self::matches_any(&input_lower, &GREETING_KEYWORDS) {
            return Intent::Chat("Привет! Чем могу помочь?".to_string());
        }

        if input_lower.contains("как дела") || input_lower.contains("how are you") {
            return Intent::Chat("Всё отлично! Готов к работе. Чем могу помочь?".to_string());
        }

        if input_lower == "кто ты"
            || input_lower == "кто за штурвалом"
            || input_lower.contains("who are you")
        {
            return Intent::Chat(
                "Я Monarch AI — ваш персональный автономный помощник v2.0.".to_string(),
            );
        }
        if Self::matches_any(&input_lower, &NEXT_TRACK_KEYWORDS) {
            return Intent::Media(MediaAction::Next);
        }
        if Self::matches_any(&input_lower, &PREV_TRACK_KEYWORDS) {
            return Intent::Media(MediaAction::Previous);
        }

        // 6. Office commands
        if Self::matches_any(&input_lower, &WORD_KEYWORDS) {
            let name =
                Self::extract_document_name(&input_lower).unwrap_or("Новый документ".to_string());
            return Intent::Office(OfficeAction::CreateWord(name));
        }
        if Self::matches_any(&input_lower, &EXCEL_KEYWORDS) {
            let name =
                Self::extract_document_name(&input_lower).unwrap_or("Новая таблица".to_string());
            return Intent::Office(OfficeAction::CreateExcel(name));
        }
        if Self::matches_any(&input_lower, &POWERPOINT_KEYWORDS) {
            let name = Self::extract_document_name(&input_lower)
                .unwrap_or("Новая презентация".to_string());
            return Intent::Office(OfficeAction::CreatePowerPoint(name));
        }

        // 8. Web shortcuts
        if input_lower.contains("ютуб") || input_lower.contains("youtube") {
            return Intent::Web("youtube.com".to_string());
        }
        if input_lower.contains("гугл") || input_lower.contains("google") {
            return Intent::Web("google.com".to_string());
        }
        if input_lower.contains("гитхаб") || input_lower.contains("github") {
            return Intent::Web("github.com".to_string());
        }

        // 9. App opening (Specific Keywords)
        if Self::matches_any(&input_lower, &APP_OPEN_KEYWORDS) {
            let app_name = Self::extract_app_name(&input_lower);
            // Ignore if app_name is empty or just "open"
            if !app_name.is_empty() && app_name != "open" && app_name != "открой" {
                 // Check against specific app list if needed, or allow general
                 // But wait, if we return Intent::App, it goes to system command. 
                 // If it's "Open Telegram", app_name="Telegram".
                 // This is correct.
                 return Intent::App(app_name);
            }
        }

        // Fallback: Standalone app names
        let standalone_apps = vec![
            "хром",
            "chrome",
            "дискорд",
            "discord",
            "телеграм",
            "telegram",
            "телега",
            "стим",
            "steam",
            "код",
            "code",
            "ворд",
            "word",
            "эксель",
            "excel",
            "блокнот",
            "notepad",
            "калькулятор",
            "calc",
            "спотифай",
            "spotify",
        ];
        if standalone_apps.contains(&input_lower) {
            return Intent::App(input_lower.to_string());
        }

        // 10. Music special case
        if input_lower.contains("музык") || input_lower.contains("music") {
            return Intent::Media(MediaAction::PlayPause);
        }

        // 10.5 Telegram messaging
        if input_lower.contains("телеграм") || input_lower.contains("telegram") {
            if input_lower.contains("напиши") || input_lower.contains("отправь") || input_lower.contains("скинь") {
                let msg = input.to_string();
                let cleaned = msg
                    .replace("напиши в телеграм", "")
                    .replace("напиши через телеграм", "")
                    .replace("напиши в телегу", "")
                    .replace("отправь в телеграм", "")
                    .replace("отправь через телеграм", "")
                    .replace("скинь в телеграм", "")
                    .replace("телеграм", "")
                    .replace("telegram", "")
                    .trim()
                    .to_string();
                
                if !cleaned.is_empty() {
                    return Intent::Telegram(cleaned);
                }
            }
        }

        // NOW CHECK FAST TRIGGERS / AGENT COMMANDS
        
        // 5.5 Professional Work Mode / Agent Trigger
        let trigger_phrases = vec!["работа", "работай", "запуск", "активируй", "монарх работа", "монарх работай", "запусти работу", "активируй работу"];
        
        let mut found_trigger = false;
        let mut matched_phrase = "";
        for phrase in &trigger_phrases {
            if input_lower.starts_with(phrase) {
                found_trigger = true;
                matched_phrase = phrase;
                break;
            }
        }

        if found_trigger {
            if input_lower == matched_phrase {
                 return Intent::ActivateWorkMode;
            }

            let prefix = format!("{} ", matched_phrase);
            let command = if input_lower.starts_with(&prefix) {
                input_lower.replacen(&prefix, "", 1)
            } else {
                input_lower.to_string()
            };

            return Intent::Agent(command);
        }
        
        if Self::matches_any(&input_lower, &WORK_MODE_KEYWORDS) {
            return Intent::ActivateWorkMode;
        }

        // 5.6 Transformation Commands
        if Self::matches_any(&input_lower, &HUMAN_FORM_KEYWORDS) {
            return Intent::Transform("human".to_string());
        }
        if Self::matches_any(&input_lower, &COSMIC_FORM_KEYWORDS) {
            return Intent::Transform("cosmic".to_string());
        }
        if Self::matches_any(&input_lower, &NORMAL_FORM_KEYWORDS) {
            return Intent::Transform("normal".to_string());
        }

        // FAST PATH: Check for exact prefix matches LAST
        let fast_triggers = [
            ("открой", Intent::Agent(input_lower.to_string())),
            ("запусти", Intent::Agent(input_lower.to_string())),
            ("open", Intent::Agent(input_lower.to_string())),
            ("launch", Intent::Agent(input_lower.to_string())),
        ];

        for (prefix, intent) in fast_triggers {
            if input_lower.starts_with(prefix) {
                return intent;
            }
        }

        // MOVED TO TOP

        if Self::matches_any(&input_lower, &WORK_MODE_KEYWORDS) {
            return Intent::ActivateWorkMode;
        }

        // 6. Greetings / Simple Chat (Fast Path < 0.1s)
        if Self::matches_any(&input_lower, &GREETING_KEYWORDS) {
            return Intent::Chat("Привет! Чем могу помочь?".to_string());
        }

        if input_lower.contains("как дела") || input_lower.contains("how are you") {
            return Intent::Chat("Всё отлично! Готов к работе. Чем могу помочь?".to_string());
        }

        if input_lower == "кто ты"
            || input_lower == "кто за штурвалом"
            || input_lower.contains("who are you")
        {
            return Intent::Chat(
                "Я Monarch AI — ваш персональный автономный помощник v2.0.".to_string(),
            );
        }
        if Self::matches_any(&input_lower, &NEXT_TRACK_KEYWORDS) {
            return Intent::Media(MediaAction::Next);
        }
        if Self::matches_any(&input_lower, &PREV_TRACK_KEYWORDS) {
            return Intent::Media(MediaAction::Previous);
        }

        // 6. Office commands (создай документ в ворде)
        if Self::matches_any(&input_lower, &WORD_KEYWORDS) {
            let name =
                Self::extract_document_name(&input_lower).unwrap_or("Новый документ".to_string());
            return Intent::Office(OfficeAction::CreateWord(name));
        }
        if Self::matches_any(&input_lower, &EXCEL_KEYWORDS) {
            let name =
                Self::extract_document_name(&input_lower).unwrap_or("Новая таблица".to_string());
            return Intent::Office(OfficeAction::CreateExcel(name));
        }
        if Self::matches_any(&input_lower, &POWERPOINT_KEYWORDS) {
            let name = Self::extract_document_name(&input_lower)
                .unwrap_or("Новая презентация".to_string());
            return Intent::Office(OfficeAction::CreatePowerPoint(name));
        }

        // 8. Web shortcuts
        if input_lower.contains("ютуб") || input_lower.contains("youtube") {
            return Intent::Web("youtube.com".to_string());
        }
        if input_lower.contains("гугл") || input_lower.contains("google") {
            return Intent::Web("google.com".to_string());
        }
        if input_lower.contains("гитхаб") || input_lower.contains("github") {
            return Intent::Web("github.com".to_string());
        }

        // 9. App opening (открой хром)
        if Self::matches_any(&input_lower, &APP_OPEN_KEYWORDS) {
            let app_name = Self::extract_app_name(&input_lower);
            if !app_name.is_empty() {
                return Intent::App(app_name);
            }
        }

        // Fallback: Standalone app names
        let standalone_apps = vec![
            "хром",
            "chrome",
            "дискорд",
            "discord",
            "телеграм",
            "telegram",
            "телега",
            "стим",
            "steam",
            "код",
            "code",
            "ворд",
            "word",
            "эксель",
            "excel",
            "блокнот",
            "notepad",
            "калькулятор",
            "calc",
            "спотифай",
            "spotify",
        ];
        if standalone_apps.contains(&input_lower) {
            return Intent::App(input_lower.to_string());
        }

        // 10. Music special case
        if input_lower.contains("музык") || input_lower.contains("music") {
            return Intent::Media(MediaAction::PlayPause);
        }

        Intent::Unknown
    }

    fn matches_any(input: &str, keywords: &[&str]) -> bool {
        let input_lower = input.to_lowercase();
        // Check for whole word match
        keywords.iter().any(|k| {
            let k_lower = k.to_lowercase();
            // A simple way is to check with spaces or at start/end
            input_lower == k_lower
                || input_lower.starts_with(&format!("{} ", k_lower))
                || input_lower.ends_with(&format!(" {}", k_lower))
                || input_lower.contains(&format!(" {} ", k_lower))
        })
    }

    fn extract_volume_level(input: &str) -> Option<u32> {
        if input.contains("громкость") || input.contains("звук на") || input.contains("volume")
        {
            if let Some(caps) = NUMBER_REGEX.find(input) {
                if let Ok(num) = caps.as_str().parse::<u32>() {
                    return Some(num.min(100));
                }
            }
        }
        None
    }

    fn extract_brightness_level(input: &str) -> Option<u32> {
        if input.contains("яркость") || input.contains("brightness") {
            if let Some(caps) = NUMBER_REGEX.find(input) {
                if let Ok(num) = caps.as_str().parse::<u32>() {
                    return Some(num.min(100));
                }
            }
        }
        None
    }

    fn extract_app_name(input: &str) -> String {
        // Remove command keywords and return the app name
        let mut result = input.to_string();
        for keyword in APP_OPEN_KEYWORDS.iter() {
            result = result.replace(keyword, "");
        }
        result.trim().to_string()
    }

    fn extract_document_name(input: &str) -> Option<String> {
        // Try to extract document name after "называется" or similar
        if let Some(pos) = input.find("называется") {
            return Some(input[pos + 10..].trim().to_string());
        }
        if let Some(pos) = input.find("с названием") {
            return Some(input[pos + 11..].trim().to_string());
        }
        None
    }

    fn extract_after_keyword(input: &str, keywords: &[&str]) -> String {
        for keyword in keywords {
            if let Some(pos) = input.find(keyword) {
                return input[pos + keyword.len()..].trim().to_string();
            }
        }
        input.to_string()
    }
}

/// Convert Intent to command/target tuple for execution
pub fn intent_to_command(intent: &Intent) -> Option<(String, String)> {
    match intent {
        &Intent::Volume(VolumeAction::Up) => {
            Some(("system_control".to_string(), "volume_up".to_string()))
        }
        &Intent::Volume(VolumeAction::Down) => {
            Some(("system_control".to_string(), "volume_down".to_string()))
        }
        &Intent::Volume(VolumeAction::Mute) => {
            Some(("system_control".to_string(), "mute".to_string()))
        }
        &Intent::Volume(VolumeAction::Set(level)) => {
            Some(("system_control".to_string(), format!("volume_{}", level)))
        }

        &Intent::Brightness(level) => Some((
            "system_control".to_string(),
            format!("brightness_{}", level),
        )),

        &Intent::System(SystemAction::Shutdown) => {
            Some(("system_control".to_string(), "shutdown".to_string()))
        }
        &Intent::System(SystemAction::Restart) => {
            Some(("system_control".to_string(), "restart".to_string()))
        }
        &Intent::System(SystemAction::Sleep) => {
            Some(("system_control".to_string(), "sleep".to_string()))
        }
        &Intent::System(SystemAction::Lock) => {
            Some(("system_control".to_string(), "lock".to_string()))
        }
        &Intent::System(SystemAction::Time) => {
            Some(("system_control".to_string(), "time".to_string()))
        }
        &Intent::System(SystemAction::Date) => {
            Some(("system_control".to_string(), "date".to_string()))
        }

        &Intent::Media(MediaAction::PlayPause) => {
            Some(("system_control".to_string(), "play_pause".to_string()))
        }
        &Intent::Media(MediaAction::Next) => {
            Some(("system_control".to_string(), "next".to_string()))
        }
        &Intent::Media(MediaAction::Previous) => {
            Some(("system_control".to_string(), "previous".to_string()))
        }

        &Intent::App(ref name) => Some(("open_app".to_string(), name.clone())),
        &Intent::Web(ref url) => Some(("open_url".to_string(), format!("https://{}", url))),

        &Intent::Office(OfficeAction::CreateWord(ref name)) => {
            Some(("office".to_string(), format!("word|{}", name)))
        }
        &Intent::Office(OfficeAction::CreateExcel(ref name)) => {
            Some(("office".to_string(), format!("excel|{}", name)))
        }
        &Intent::Office(OfficeAction::CreatePowerPoint(ref name)) => {
            Some(("office".to_string(), format!("ppt|{}", name)))
        }
        &Intent::Office(OfficeAction::OpenTemplate(ref template)) => {
            Some(("office".to_string(), format!("template|{}", template)))
        }

        &Intent::File(ref action, ref path) => {
            Some(("file_operation".to_string(), format!("{}|{}", action, path)))
        }
        &Intent::Search(ref query) => Some(("search".to_string(), query.clone())),

        &Intent::ActivateWorkMode => Some(("activate_work_mode".to_string(), "agent".to_string())),
        &Intent::Transform(ref form) => Some(("transform".to_string(), form.clone())),

        &Intent::Agent(ref cmd) => Some(("agent_command".to_string(), cmd.clone())),
        &Intent::Academic(ref query) => Some(("academic_solve".to_string(), query.clone())),
        &Intent::GenerateImage(ref prompt) => Some(("generate_image".to_string(), prompt.clone())),
        &Intent::Telegram(ref msg) => Some(("telegram_send".to_string(), msg.clone())),
        &Intent::Chat(_) => None,
        &Intent::Unknown => None,
    }
}
