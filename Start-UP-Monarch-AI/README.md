# Monarch AI - Start-UP Package

## 📦 Структура

```
Start-UP-Monarch-AI\
├── Backend\              # Backend сервер (Node.js + Express)
│   ├── server.js
│   ├── package.json
│   ├── .env
│   └── prompts\
│
├── Tauri\                # Rust/Tauri desktop приложение
│   ├── Monarch AI_1.0.0_x64-setup.exe  (после сборки)
│   └── monarch-ai.exe                   (после сборки)
│
└── Electron\             # Electron desktop приложение (опционально)
    └── Monarch-AI-Setup.exe             (если будет собран)
```

---

## 🚀 Быстрый старт

### 1. Запуск Backend

```bash
cd D:\Monarch-AI\Start-UP-Monarch-AI\Backend
npm install
npm start
```

Backend запустится на `http://localhost:3000`

---

### 2. Сборка Tauri приложения

**Вариант A: Через батник (рекомендуется)**

```bash
cd D:\Monarch-AI\desktop-tauri
.\build-tauri.bat
```

Скрипт автоматически:
- Настроит PATH
- Соберет приложение
- Скопирует .exe в Start-UP-Monarch-AI\Tauri\

**Вариант B: Вручную**

```bash
# Перезапустить терминал (чтобы PATH обновился)
cd D:\Monarch-AI\desktop-tauri
npx @tauri-apps/cli build
```

Результат:
- `src-tauri\target\release\monarch-ai.exe` - портативная версия
- `src-tauri\target\release\bundle\nsis\Monarch AI_1.0.0_x64-setup.exe` - инсталлятор

---

## 📋 Готовые файлы

После сборки в `Start-UP-Monarch-AI\Tauri\`:

1. **Monarch AI_1.0.0_x64-setup.exe** - Инсталлятор
   - Размер: ~15-20 MB
   - Устанавливает приложение в Program Files
   - Создает ярлыки на рабочем столе

2. **monarch-ai.exe** - Портативная версия
   - Размер: ~10-15 MB
   - Запускается без установки
   - Можно носить на флешке

---

## ⚙️ Конфигурация

### Backend (.env)

```env
GEMINI_API_KEY=AIzaSyBM8sdvfgvdiugvbIfwSQFTDn69PeFB92k
ELEVENLABS_API_KEY=sk_4d887c1cda23d352f0bba65be8b68a82a13d7868e1c7ee25
PORT=3000
MONGODB_URI=mongodb://localhost:27017/monarch-ai
```

### Desktop App

Приложение автоматически подключается к:
- **Локальный backend**: `http://localhost:3000`
- **Облачный backend**: (если настроен)

---

## 🎯 Использование

### 1. Запустить Backend

```bash
cd Start-UP-Monarch-AI\Backend
npm start
```

### 2. Запустить Desktop App

Двойной клик на `monarch-ai.exe` или установить через `Monarch AI_1.0.0_x64-setup.exe`

### 3. Использовать голосовое управление

1. Нажать на кнопку микрофона
2. Сказать "Монарх"
3. Произнести команду

---

## 📊 Технические характеристики

### Tauri Version

- **Размер**: ~15 MB
- **RAM**: ~80 MB
- **Запуск**: <1 сек
- **Технологии**: Rust + WebView
- **Безопасность**: Высокая

### Backend

- **Технологии**: Node.js + Express
- **AI**: Google Gemini Pro
- **TTS**: ElevenLabs
- **База данных**: MongoDB (опционально)

---

## 🔧 Troubleshooting

### Backend не запускается

```bash
# Установить зависимости
cd Start-UP-Monarch-AI\Backend
npm install

# Проверить порт
netstat -ano | findstr :3000
```

### Tauri не собирается

```bash
# Проверить Rust
D:\Tools\cargo\bin\cargo --version

# Если не работает - перезапустить терминал
# PATH обновляется только в новых сессиях
```

### Микрофон не работает

- Разрешить доступ к микрофону в настройках Windows
- Использовать Chrome/Edge (Web Speech API)

---

## 📝 Следующие шаги

1. ✅ Собрать Tauri приложение
2. ✅ Протестировать .exe
3. ✅ Проверить все функции
4. ⬜ Деплой backend на облако (опционально)
5. ⬜ Настроить автообновление
