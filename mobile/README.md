# Monarch-AI Mobile Apps

Мобильные приложения для Android и iOS на базе Capacitor.

## Структура

```
mobile/
├── android/          # Android проект
├── ios/             # iOS проект  
├── src/             # Общий код (React)
├── public/          # Статические файлы
└── capacitor.config.ts
```

## Технологии

- **Capacitor** - нативная обертка для веб-приложений
- **React** - UI framework
- **TypeScript** - язык программирования
- **Socket.IO** - real-time связь с backend
- **Capacitor Plugins**:
  - Speech Recognition - голосовой ввод
  - Text-to-Speech - голосовой вывод
  - Haptics - вибрация
  - Network - проверка подключения

## Установка

```bash
cd mobile
npm install
```

## Разработка

### Android
```bash
npm run android
```

### iOS  
```bash
npm run ios
```

## Сборка

### Android APK
```bash
npm run build:android
```

### iOS App
```bash
npm run build:ios
```

## Публикация

### Google Play
1. Создать подписанный APK/AAB
2. Загрузить в Google Play Console
3. Заполнить описание и скриншоты
4. Отправить на модерацию

### App Store
1. Создать архив в Xcode
2. Загрузить через App Store Connect
3. Заполнить метаданные
4. Отправить на модерацию
