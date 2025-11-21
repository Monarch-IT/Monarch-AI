# Подключение проекта к GitHub

## ✅ Что уже сделано:

1. ✅ Git репозиторий инициализирован
2. ✅ Создан .gitignore
3. ✅ Создан README.md
4. ✅ Настроен Git config (username: Borutoplay, email: chikplay@mail.ru)
5. ✅ Создан первый коммит (38 файлов)

---

## 🚀 Следующие шаги:

### Вариант 1: Создать репозиторий через веб-интерфейс GitHub

1. **Перейдите на GitHub**: https://github.com/new

2. **Заполните форму**:
   - Repository name: `Monarch-AI`
   - Description: `Десктопный AI ассистент с голосовым управлением и запуском приложений`
   - Visibility: Public (или Private, на ваш выбор)
   - ❌ **НЕ** инициализируйте с README, .gitignore или license (у нас уже есть)

3. **Нажмите "Create repository"**

4. **Выполните команды** (скопируйте из GitHub или используйте ниже):

```bash
cd d:\Projects\Monarch-AI
git remote add origin https://github.com/Borutoplay/Monarch-AI.git
git push -u origin main
```

---

### Вариант 2: Создать репозиторий через GitHub CLI (если установлен)

```bash
cd d:\Projects\Monarch-AI

# Создать репозиторий
gh repo create Monarch-AI --public --source=. --remote=origin --push

# Или для приватного репозитория
gh repo create Monarch-AI --private --source=. --remote=origin --push
```

---

## 📝 После создания репозитория

Ваш проект будет доступен по адресу:
**https://github.com/Borutoplay/Monarch-AI**

### Рекомендуемые настройки репозитория:

1. **Topics (теги)**:
   - `electron`
   - `react`
   - `typescript`
   - `ai-assistant`
   - `voice-control`
   - `desktop-app`

2. **About** (описание):
   ```
   Десктопный AI ассистент с голосовым управлением и запуском приложений
   ```

3. **Website**:
   - Можете добавить ссылку на релизы или документацию

---

## 🔄 Дальнейшая работа с Git

### Добавление изменений:
```bash
git add .
git commit -m "Описание изменений"
git push
```

### Создание новой ветки:
```bash
git checkout -b feature/new-feature
# Внесите изменения
git add .
git commit -m "Add new feature"
git push -u origin feature/new-feature
```

### Обновление из удалённого репозитория:
```bash
git pull
```

---

## 📦 GitHub Releases

После того как вы соберёте exe файлы, можете создать релиз:

1. Перейдите в **Releases** → **Create a new release**
2. Создайте тег: `v1.0.0`
3. Заголовок: `Monarch AI Desktop v1.0.0`
4. Загрузите файлы:
   - `Monarch-AI-Setup-1.0.0.exe`
   - `Monarch-AI-Web-Setup-1.0.0.exe`
5. Опишите изменения
6. Нажмите **Publish release**

---

## ✨ Готово!

Теперь ваш проект на GitHub и готов к совместной разработке! 🎉
