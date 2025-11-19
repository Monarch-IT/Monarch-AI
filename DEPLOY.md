# Деплой Monarch AI на Render.com (Бесплатно, 24/7)

## Шаг 1: Подготовка GitHub репозитория

1. Создайте GitHub репозиторий для проекта (если еще не создан)
2. Загрузите папку `backend` в репозиторий:

```bash
cd d:\Projects\Monarch-AI
git init
git add backend/
git commit -m "Add Monarch AI backend"
git remote add origin https://github.com/ваш-username/monarch-ai.git
git push -u origin main
```

## Шаг 2: Деплой на Render.com

1. Зарегистрируйтесь на [Render.com](https://render.com) (можно через GitHub)

2. Нажмите **"New +"** → **"Web Service"**

3. Подключите ваш GitHub репозиторий

4. Настройте сервис:
   - **Name**: `monarch-ai-backend`
   - **Region**: `Frankfurt` (ближе к вам)
   - **Branch**: `main`
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: **Free**

5. Добавьте переменные окружения (Environment Variables):
   - `ELEVENLABS_API_KEY` = `9a43a246e882bb74b7b70661ba34e829bf0b453c715be0b1d3db1f51c9e91392`
   - `NODE_ENV` = `production`
   - `SERVER_URL` = `https://monarch-ai-backend.onrender.com` (замените на ваш URL после создания)

6. Нажмите **"Create Web Service"**

7. Дождитесь завершения деплоя (3-5 минут)

8. Ваш сервер будет доступен по адресу: `https://monarch-ai-backend.onrender.com`

## Шаг 3: Настройка UptimeRobot (Предотвращение засыпания)

1. Зарегистрируйтесь на [UptimeRobot.com](https://uptimerobot.com) (бесплатно)

2. Нажмите **"+ Add New Monitor"**

3. Настройте монитор:
   - **Monitor Type**: `HTTP(s)`
   - **Friendly Name**: `Monarch AI Backend`
   - **URL**: `https://monarch-ai-backend.onrender.com/health`
   - **Monitoring Interval**: `5 minutes` (минимальный для бесплатного плана)

4. Нажмите **"Create Monitor"**

✅ Теперь UptimeRobot будет пинговать ваш сервер каждые 5 минут, предотвращая засыпание!

## Шаг 4: Настройка Cron-job.org (Резервный пинг)

1. Зарегистрируйтесь на [Cron-job.org](https://cron-job.org) (бесплатно)

2. Нажмите **"Create cronjob"**

3. Настройте задачу:
   - **Title**: `Monarch AI Keep-Alive`
   - **Address**: `https://monarch-ai-backend.onrender.com/ping`
   - **Schedule**: `Every 10 minutes` (выберите `*/10 * * * *`)
   - **Enabled**: ✅

4. Нажмите **"Create"**

✅ Теперь у вас двойная защита от засыпания!

## Шаг 5: Проверка работы

Откройте в браузере:
- Главная страница: `https://monarch-ai-backend.onrender.com`
- Health check: `https://monarch-ai-backend.onrender.com/health`
- Ping: `https://monarch-ai-backend.onrender.com/ping`

Вы должны увидеть JSON ответы, подтверждающие работу сервера.

## Шаг 6: Обновление URL в приложении

После деплоя обновите URL сервера в вашем Electron приложении:

1. Откройте `d:\Projects\Monarch-AI\frontend\src\services\CloudService.ts`
2. Замените `SERVER_URL` на ваш реальный URL: `https://monarch-ai-backend.onrender.com`

## Автоматическое обновление

Render.com автоматически обновит сервер при каждом push в GitHub:

```bash
git add .
git commit -m "Update backend"
git push
```

Render автоматически пересоберет и задеплоит новую версию!

## Мониторинг

- **Render Dashboard**: https://dashboard.render.com - логи, метрики, статус
- **UptimeRobot**: https://uptimerobot.com/dashboard - uptime статистика
- **Cron-job.org**: https://cron-job.org/en/members/jobs/ - история пингов

## Важные заметки

> [!IMPORTANT]
> - Бесплатный tier Render.com имеет ограничение: 750 часов в месяц (достаточно для 24/7)
> - Сервер может "холодно стартовать" (15-30 сек) после периода неактивности
> - UptimeRobot + Cron-job.org + встроенный self-ping = 99.9% uptime

> [!TIP]
> Для мгновенного отклика добавьте в Electron приложение прогрев сервера при запуске приложения

## Troubleshooting

**Сервер засыпает несмотря на пинги:**
- Проверьте, что UptimeRobot и Cron-job активны
- Убедитесь, что `/health` endpoint отвечает корректно

**Ошибка деплоя:**
- Проверьте логи в Render Dashboard
- Убедитесь, что `package.json` и `server.js` в папке `backend`

**WebSocket не подключается:**
- Render.com поддерживает WebSocket на бесплатном плане
- Проверьте CORS настройки в `server.js`
