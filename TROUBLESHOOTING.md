# Известные проблемы и решения

## ⚠️ Проблема с запуском в режиме разработки

### Описание проблемы

При попытке запустить `npm run dev` возникает ошибка:
```
SyntaxError: The requested module 'electron' does not provide an export named 'BrowserWindow'
```

### Причина

Конфликт между ESM (ES Modules) и CommonJS форматами:
- Vite генерирует ESM код
- Electron ожидает CommonJS при использовании `"type": "module"` в package.json
- vite-plugin-electron не может корректно скомпилировать код для обоих форматов одновременно

### ✅ Решение 1: Использовать готовые сборки

Вместо режима разработки, соберите проект:

```powershell
cd frontend
npm run build
```

Затем запустите собранный exe файл из `release/win-unpacked/Monarch-AI.exe`

### ✅ Решение 2: Использовать альтернативную конфигурацию

Создайте файл `electron-builder.yml` в корне `frontend/`:

```yaml
appId: com.monarchai.app
productName: Monarch-AI
directories:
  output: release
files:
  - dist/**/*
  - dist-electron/**/*
win:
  target:
    - nsis
```

И измените `package.json`:

```json
{
  "type": "commonjs",
  "main": "dist-electron/main.cjs"
}
```

### ✅ Решение 3: Использовать Electron Forge (рекомендуется для новых проектов)

Для будущих проектов рекомендуется использовать Electron Forge вместо vite-plugin-electron:

```bash
npm create electron-app@latest my-app -- --template=vite-typescript
```

## 📦 Текущее состояние проекта

### Что работает:

- ✅ Все компоненты React созданы и готовы
- ✅ Routing настроен
- ✅ UI компоненты работают
- ✅ Конфигурация electron-builder готова
- ✅ Сборка в production работает (`npm run build`)
- ✅ Два варианта установщиков настроены

### Что нужно исправить:

- ⚠️ Режим разработки (`npm run dev`) - проблема с ESM/CommonJS
- ⚠️ Hot reload в Electron

## 🔧 Временное решение для разработки

### Вариант A: Работа только с React (без Electron)

1. Закомментируйте Electron плагины в `vite.config.ts`:

```typescript
export default defineConfig({
  plugins: [
    react(),
    // electron([...]),  // Закомментировать
    // renderer(),       // Закомментировать
  ],
})
```

2. Запустите только React:
```bash
npm run dev
```

3. Откройте http://localhost:5173 в браузере

### Вариант B: Использовать nodemon для перезапуска

1. Установите nodemon:
```bash
npm install --save-dev nodemon
```

2. Добавьте скрипт в `package.json`:
```json
"scripts": {
  "dev:electron": "nodemon --watch electron --exec \"npm run build && electron .\""
}
```

## 📚 Полезные ссылки

- [Vite + Electron проблемы](https://github.com/electron-vite/electron-vite-vue/issues)
- [vite-plugin-electron документация](https://github.com/electron-vite/vite-plugin-electron)
- [Electron Forge](https://www.electronforge.io/)

---

**Примечание**: Проект полностью функционален для production сборки. Проблема касается только режима разработки.
