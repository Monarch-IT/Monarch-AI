# Monarch AI Desktop

<div align="center">

![Monarch AI](https://img.shields.io/badge/Monarch-AI-purple?style=for-the-badge)
![Electron](https://img.shields.io/badge/Electron-29.1.0-blue?style=for-the-badge&logo=electron)
![React](https://img.shields.io/badge/React-18.2.0-61dafb?style=for-the-badge&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.2.2-3178c6?style=for-the-badge&logo=typescript)

**Десктопный AI ассистент с голосовым управлением и запуском приложений**

[Скачать релиз](#) • [Документация](BUILD.md) • [Walkthrough](walkthrough.md)

</div>

---

## 🎯 О проекте

Monarch AI Desktop - это мощный десктопный AI ассистент, созданный на базе Electron, React и TypeScript. Проект включает **две версии**:

### 📦 Версии

| Версия | Описание | Размер |
|--------|----------|--------|
| **Monarch-AI** | Полнофункциональная локальная версия с возможностью доработки | ~100 MB |
| **Monarch-AI-Web** | Веб-зеркало сайта monarch-ai.lovable.app | ~50 MB |

---

## ✨ Возможности

### 🎤 Голосовой ассистент
- Интерфейс с анимированной кнопкой микрофона
- Визуальная обратная связь при прослушивании
- Отображение транскрипта и ответов
- Современный UI с градиентами

### 🚀 Запуск приложений

**Веб-сервисы:**
- 🌐 Google
- ▶️ YouTube
- 💻 GitHub

**Десктопные приложения:**
- 🎮 Steam
- 💬 Discord
- 📝 Visual Studio Code
- 🐍 PyCharm
- 🔧 Visual Studio

**Дополнительно:**
- Ввод произвольного URL или пути
- Поддержка протоколов (discord://)
- Поддержка команд (code, npm и т.д.)

### 🔐 Аутентификация
- Форма входа/регистрации
- Google OAuth (UI готов)
- Безопасное хранение сессий

### 🪟 Кастомное окно
- Frameless дизайн
- Кнопки управления (свернуть, развернуть, закрыть)
- Перетаскивание окна

---

## 🛠️ Технологии

- **Electron** 29.1.0 - Desktop framework
- **React** 18.2.0 - UI library
- **TypeScript** 5.2.2 - Type safety
- **Vite** 5.1.4 - Build tool
- **Framer Motion** 11.0.8 - Animations
- **Tailwind CSS** 3.4.1 - Styling
- **Lucide React** 0.344.0 - Icons
- **React Router** 7.9.6 - Routing

---

## 🚀 Быстрый старт

### Требования
- Node.js 18+
- npm или yarn

### Установка

```bash
# Клонировать репозиторий
git clone https://github.com/YOUR_USERNAME/Monarch-AI.git
cd Monarch-AI/frontend

# Установить зависимости
npm install

# Запустить в режиме разработки
npm run dev
```

---

## 📦 Сборка

### Автоматическая сборка обеих версий

```powershell
# Windows PowerShell
.\build-both.ps1
```

### Ручная сборка

#### Локальная версия
```bash
cd frontend
npm run build
```

#### Веб-зеркало
```bash
cd frontend
copy package-web.json package.json
copy vite.config.web.ts vite.config.ts
npm run build
```

**Результаты:**
- `frontend/release/Monarch-AI-Setup-1.0.0.exe`
- `frontend/release-web/Monarch-AI-Web-Setup-1.0.0.exe`

Подробнее: [BUILD.md](BUILD.md)

---

## 📁 Структура проекта

```
Monarch-AI/
├── frontend/
│   ├── electron/           # Electron main процесс
│   │   ├── main.ts         # Локальная версия
│   │   ├── main-web.ts     # Веб-зеркало
│   │   └── preload.ts      # Preload скрипт
│   ├── src/
│   │   ├── components/     # React компоненты
│   │   ├── services/       # Сервисы (app launcher)
│   │   └── electron.d.ts   # TypeScript типы
│   └── package.json
├── backend/                # Backend (опционально)
├── build-both.ps1          # Скрипт сборки
└── BUILD.md                # Инструкции по сборке
```

---

## 🔒 Безопасность

Проект использует лучшие практики безопасности Electron:

```typescript
webPreferences: {
  nodeIntegration: false,      // ❌ Node.js в renderer
  contextIsolation: true,      // ✅ Изоляция контекста
  webSecurity: true,           // ✅ Веб-безопасность
  preload: 'preload.js'        // ✅ Безопасный мост
}
```

---

## 🤝 Участие в разработке

Приветствуются любые предложения и улучшения!

1. Fork проекта
2. Создайте feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit изменения (`git commit -m 'Add some AmazingFeature'`)
4. Push в branch (`git push origin feature/AmazingFeature`)
5. Откройте Pull Request

---

## 📝 Лицензия

Этот проект распространяется под лицензией MIT. См. файл `LICENSE` для подробностей.

---

## 👨‍💻 Автор

**Monarch AI Team**

---

## 🙏 Благодарности

- [Electron](https://www.electronjs.org/)
- [React](https://react.dev/)
- [Vite](https://vitejs.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Framer Motion](https://www.framer.com/motion/)

---

<div align="center">

**Сделано с ❤️ для сообщества**

⭐ Поставьте звезду, если проект вам понравился!

</div>
