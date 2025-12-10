# Monarch AI

**Голосовой AI-ассистент нового поколения с функцией обучения**

![Monarch AI](https://img.shields.io/badge/version-1.0.0-blue)
![Rust](https://img.shields.io/badge/rust-1.70+-orange)
![Tauri](https://img.shields.io/badge/tauri-1.5-green)

## 🚀 Особенности

### 🧠 Умное обучение
- AI спрашивает при неизвестной команде
- Запоминает ваши ответы навсегда
- Синхронизация через облако (MongoDB Atlas)

### 🎨 Генерация изображений
- Команда: "Сгенерируй изображение [описание]"
- Использует Pollinations.ai

### 🔆 Управление системой
- Громкость, яркость, музыка
- Запуск приложений (умный поиск)
- Системные команды (shutdown, restart, lock)

### 🎵 Музыка
- Интеграция с Яндекс.Музыка
- Управление воспроизведением

## 📦 Установка

1. Скачайте установщик из `Start-UP-Monarch-AI/Installer/`
2. Запустите `Monarch-AI-Installer.exe` или `.msi`
3. Следуйте инструкциям установщика

## 🎯 Использование

1. Запустите приложение
2. Скажите "Монарх" для активации
3. Дайте команду (например, "Открой YouTube")

### Примеры команд

```
Монарх, включи музыку
Монарх, громкость 50
Монарх, сгенерируй изображение кота в космосе
Монарх, яркость 30
Монарх, открой Chrome
```

## 🛠️ Технологии

- **Backend**: Rust + Tauri
- **Frontend**: React + TypeScript + Vite
- **AI**: Ollama (tinyllama)
- **Database**: SQLite (local) + MongoDB Atlas (cloud)
- **TTS**: Windows SAPI
- **Voice**: Web Speech API

## 📝 Лицензия

MIT License

## 👨‍💻 Автор

Borutoplay
