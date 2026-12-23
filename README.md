# ILoveYouSasha

Статический сайт с Telegram-аналитикой.

## Локальный запуск

```powershell
powershell.exe -ExecutionPolicy Bypass -File .\server.ps1
```

Открыть `http://127.0.0.1:8000`.

## GitHub

В репозиторий нужно добавить все файлы проекта, кроме `.env`.

Обязательно загрузить:

- `index.html`
- `text.html`
- `style.css`
- `script.js`
- `text.js`
- `tracker.js`
- `server.ps1`
- `photos/`
- `api/`
- `lib/`
- `vercel.json`
- `.gitignore`
- `.env.example`

Не добавлять:

- `.env`
- локальные временные файлы

## Vercel

1. Создать репозиторий `ILoveYouSasha` на GitHub.
2. Загрузить туда файлы проекта.
3. В Vercel выбрать **Add New → Project → Import Git Repository**.
4. В настройках проекта добавить переменную окружения:
   - Name: `TELEGRAM_BOT_TOKEN`
   - Value: токен Telegram-бота
5. Нажать **Deploy**.

После деплоя Vercel выдаст публичный URL сайта. Для домена нужно добавить его в
настройках проекта Vercel через **Domains**.
