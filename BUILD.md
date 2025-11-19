# Monarch AI - Build Instructions

Этот проект содержит два варианта Electron приложения:

## 1. Monarch-AI-Web (Веб-зеркало)
Загружает удалённый сайт monarch-ai.lovable.app

### Сборка:
```bash
cd frontend
# Копируем конфигурацию для веб-версии
copy package-web.json package.json
copy vite.config.web.ts vite.config.ts
# Собираем
npm run build
```

Результат: `release-web/Monarch-AI-Web-Setup-1.0.0.exe`

## 2. Monarch-AI (Локальная версия)
Полнофункциональное локальное приложение с:
- Голосовым ассистентом
- Запуском веб-сервисов (Google, YouTube, GitHub и т.д.)
- Запуском десктопных приложений (Steam, Discord, VS Code, PyCharm и т.д.)
- Возможностью доработки и расширения

### Сборка:
```bash
cd frontend
# Используем основную конфигурацию (уже настроена)
npm run build
```

Результат: `release/Monarch-AI-Setup-1.0.0.exe`

## Быстрая сборка обеих версий:

### PowerShell скрипт:
```powershell
cd frontend

# Сохраняем оригинальные файлы
Copy-Item package.json package-local.json
Copy-Item vite.config.ts vite.config.local.ts

# Собираем локальную версию
Write-Host "Building local version..." -ForegroundColor Green
npm run build

# Собираем веб-версию
Write-Host "Building web mirror version..." -ForegroundColor Green
Copy-Item package-web.json package.json -Force
Copy-Item vite.config.web.ts vite.config.ts -Force
npm run build

# Восстанавливаем оригинальные файлы
Copy-Item package-local.json package.json -Force
Copy-Item vite.config.local.ts vite.config.ts -Force

Write-Host "Build complete!" -ForegroundColor Green
Write-Host "Local version: release/Monarch-AI-Setup-1.0.0.exe" -ForegroundColor Cyan
Write-Host "Web version: release-web/Monarch-AI-Web-Setup-1.0.0.exe" -ForegroundColor Cyan
```

## Различия между версиями:

| Функция | Web Mirror | Local |
|---------|-----------|-------|
| Загрузка сайта | ✅ Удалённый | ✅ Локальный |
| Голосовой ассистент | ✅ (с сайта) | ✅ |
| Запуск приложений | ❌ | ✅ |
| Офлайн работа | ❌ | ✅ |
| Доработка | ❌ | ✅ |
| Размер | ~50MB | ~100MB |
