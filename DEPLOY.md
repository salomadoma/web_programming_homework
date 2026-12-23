# ДЗ №6 — публикация KickBoard на Vercel и Supabase

Используются два сервиса:

- **Vercel Hobby** — страницы сайта и Node.js API.
- **Supabase Free** — база PostgreSQL для постоянного хранения прогнозов.

Схема: браузер → `/api/predictions` на Vercel → таблица Supabase. Повторный деплой не стирает таблицу. Ключ базы находится только на сервере.

Ветка для задания — `hw-6` от `hw-5`. Отдельная папка `hw-6` не нужна. Сливать домашку в `main` для публикации не обязательно.

## 1. Загрузить подготовку на GitHub

Откройте терминал VS Code в корне репозитория:

```powershell
cd C:\Users\HSE_Broadcast\Documents\GitHub\web_programming_homework
git status
```

Если показано `On branch hw-6`, ветка уже создана. Если вы ещё на `hw-5`, выполните:

```powershell
git switch -c hw-6
```

Проверьте сборку:

```powershell
npm.cmd run build
```

Команда запускает тесты и копирует пять страниц, CSS, JS и изображения в `dist/`. Секреты и исходники backend в публичную папку не копируются. `dist/` не нужно добавлять в Git: Vercel соберёт её сам.

Подготовьте изменения:

```powershell
git add .gitignore .env.example .node-version vercel.json DEPLOY.md package.json api backend scripts supabase README.md
git diff --cached --stat
```

Просмотрите список. Ранее подготовленные изменения тоже могут попасть в коммит. Файл `.env` с настоящими ключами не должен там появиться.

```powershell
git commit -m "ДЗ №6: деплой на Vercel и хранение прогнозов в Supabase"
git push -u origin hw-6
```

Если остальные изменения уже сохранены и нужно загрузить только восстановленную инструкцию:

```powershell
git add DEPLOY.md
git diff --cached --stat
git commit -m "Добавлена инструкция деплоя"
git push
```

Для проверки преподавателем можно открыть PR с `base: hw-5` и `compare: hw-6`. Пока ДЗ №5 не слито в main, так будут видны именно изменения деплоя.

## 2. Создать бесплатную базу Supabase

1. Откройте [Supabase Dashboard](https://supabase.com/dashboard), войдите через GitHub или зарегистрируйтесь.
2. Создайте организацию на тарифе **Free**, затем **New project** в этой организации.
3. Назовите проект `kickboard`, задайте пароль базы и выберите доступный регион. Сохраните пароль отдельно: это НЕ ключ, нужный нашему API.
4. Дождитесь готовности проекта.
5. Откройте **SQL Editor → New query**.
6. В VS Code откройте [supabase/schema.sql](./supabase/schema.sql), скопируйте всё его содержимое в SQL Editor и нажмите **Run**.
7. В **Table Editor** должна появиться таблица `predictions`.

SQL создаёт таблицу, ограничения для имени и счёта, индекс сортировки и включает RLS. Политики публичной записи добавлять не нужно: посетители работают через наш API. Не отключайте RLS.

Получите два значения:

- **SUPABASE_URL**: базовый URL проекта вида `https://идентификатор.supabase.co`, без `/rest/v1`. Доступен через кнопку **Connect** (Project URL / Data API URL) или настройки Data API.
- **SUPABASE_SECRET_KEY**: откройте **Project Settings → API Keys → Secret keys**. Создайте ключ, если его нет, и скопируйте значение, начинающееся с `sb_secret_`.

Нужен новый **secret key**, не `sb_publishable_`, не старый `anon`, не пароль базы и не персональный access token Supabase.

Реальные значения НЕ вставляйте в HTML, клиентский JavaScript, README, SQL или коммиты. В Vercel они задаются как переменные окружения.

## 3. Создать проект Vercel на Hobby

1. Откройте [Vercel](https://vercel.com/), войдите через GitHub.
2. Выберите личный тариф **Hobby**. Pro и Pro Trial для задания не нужны.
3. Нажмите **Add New → Project**.
4. Разрешите доступ к `salomadoma/web_programming_homework` и нажмите **Import**.
5. Укажите настройки:

| Настройка | Значение |
| --- | --- |
| Framework Preset | Other |
| Root Directory | Корень репозитория, `./`; НЕ `hw-1` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | Стандартная, без изменения |
| Node.js Version | 24.x |
| Production Branch | `hw-6` (см. следующий раздел) |

На Vercel команда `npm start` НЕ используется: обработчики из корневой папки `api/` запускаются как Functions. Локальный `npm.cmd start` продолжает работать.

Добавьте в **Environment Variables**:

| Имя | Значение |
| --- | --- |
| SUPABASE_URL | URL вашего проекта Supabase |
| SUPABASE_SECRET_KEY | Ваш secret key `sb_secret_...` |

Выберите окружения **Production** и **Preview**. `Development` для публикации не обязателен. Префиксы `VITE_` и `NEXT_PUBLIC_` добавлять нельзя: ключ предназначен для backend.

Не задавайте `HOST`, `PORT` и `DATA_FILE`: для Functions они не нужны. Нажмите **Deploy**.

### Важно: Vercel должен публиковать hw-6, а не старую main

Vercel обычно выбирает `main` при первом импорте. Если в окне импорта можно выбрать ветку — выберите `hw-6`.

Если выбора нет или первый деплой ушёл из `main`:

1. Откройте проект → **Settings → Environments → Production**.
2. В **Branch Tracking** укажите `hw-6`, нажмите **Save**. В старом интерфейсе поле может находиться в **Settings → Git → Production Branch**.
3. Проверьте Environment Variables для Production и настройки сборки из таблицы.
4. Откройте **Deployments → … → Create Deployment**, введите `hw-6` как Git Reference и запустите деплой. Если предлагается выбор окружения, укажите Production.
5. Проверьте у нового деплоя ветку `hw-6`, статус **Ready** и окружение **Production**.

Первый запуск старой `main` может не пройти сборку: в ней ещё нет команды build и API. Это не повод сливать PR. Не выбирайте просто Redeploy у старого коммита main — это пересоберёт старый код.

Production Branch задаётся в настройках Vercel; `vercel.json` не меняет её автоматически.

## 4. Получить публичную ссылку

В **Domains** или через **Visit** скопируйте назначенный проекту production-адрес `https://...vercel.app`. Точный адрес будет известен после создания проекта.

Проверьте доступ без входа:

1. Откройте адрес в приватном окне без авторизации в Vercel.
2. Если сайт просит войти, убедитесь, что скопирован **production domain**, а не защищённый preview URL.
3. В **Settings → Deployment Protection** используйте настройку, оставляющую production domain публичным, например Standard Protection. Не включайте защиту всех адресов входом в Vercel.

После публикации добавьте настоящий адрес в README строкой «Приложение: …». Сам PR не является ссылкой на работающее приложение.

## 5. Проверить API и постоянное хранение

1. Откройте все пять страниц, проверьте поиск, фильтры, фотографии и избранное.
2. Перейдите на `/api/health`: ожидается `{"status":"ok"}`. Это проверка API, но не подключения к базе.
3. Перейдите на `/api/matches`: должен вернуться список матчей.
4. Откройте `/api/predictions?matchId=8`: на пустой базе ожидается `{"predictions":[]}`, а не ошибка 503.
5. На странице «Матч» отправьте прогноз. В DevTools → Network у POST `/api/predictions` должен быть статус **201**.
6. Обновите страницу и откройте приложение в другом браузере: прогноз должен остаться.
7. В Supabase → Table Editor → predictions должна появиться новая строка.
8. Сделайте Redeploy именно деплоя hw-6 на Vercel. После готовности сайта прогноз должен остаться: он хранится в Supabase, а не в файлах Vercel.

Существующие записи из локального `backend/data/predictions.json` не загружаются автоматически. Облачная таблица сначала пустая.

## Локальный запуск

Обычный режим без облака:

```powershell
npm.cmd start
```

Откройте http://127.0.0.1:3000. Прогнозы сохраняются в локальный JSON.

Чтобы проверить облачную базу локально:

1. Скопируйте `.env.example` в `.env` в корне.
2. Впишите настоящие URL и secret key только в `.env`.
3. Выполните `npm.cmd run start:cloud`.

Файл `.env` игнорируется Git и не попадает в `dist/`. При подключении к тому же Supabase-проекту записи будут видны и на опубликованном сайте.

## Устройство кода

- `backend/api.js` — общие GET/POST-маршруты для локального сервера и Vercel.
- `api/health.js`, `api/matches.js`, `api/predictions.js` — входы Vercel Functions.
- `backend/vercel-handler.js` — облачный обработчик, всегда требует настройки Supabase.
- `backend/supabase-store.js` — серверные запросы к Supabase, таймаут и обработка ошибок.
- `backend/store.js` — выбор облачного или локального хранилища.
- `backend/predictions.js` — проверка прогнозов и локальный JSON.
- `supabase/schema.sql` — создание таблицы.
- `scripts/build.mjs` — подготовка публичных файлов.
- `vercel.json` — конфигурация сборки и Functions.
- `.env.example` — образец переменных без настоящих секретов.

GET возвращает последние 100 прогнозов по всем матчам, интерфейс показывает последние 10 выбранного матча. База хранит и более старые записи. Каждый POST добавляет отдельную строку: экземпляры Functions не перезаписывают общий файл.

## Бесплатные тарифы и ограничения

По условиям, проверенным при подготовке инструкции:

- Vercel Hobby бесплатен для личных некоммерческих проектов в пределах лимитов.
- Supabase Free предоставляет базу до 500 МБ и ограниченные ресурсы.
- При низкой активности за неделю Supabase может приостановить проект. Откройте Dashboard → проект → **Resume project** и дождитесь восстановления. Перед сдачей проверьте сайт и отправку прогноза заранее.
- Перезапуск или деплой Vercel не очищает базу. Удаление Supabase-проекта удаляет её данные.
- При превышении лимитов бесплатные сервисы могут ограничить работу. Не подключайте платный тариф, если хотите оставаться в бесплатных пределах.

Публичный учебный API позволяет создавать прогнозы без регистрации; авторизации и защиты от массовой отправки в этой домашке нет. Для демонстрации используйте отдельный Supabase-проект без посторонних данных.

## Если что-то не работает

| Симптом | Что проверить |
| --- | --- |
| Сайт старый или нет API | Ветка деплоя должна быть hw-6 |
| На главной 404 | Root Directory = корень, Output Directory = dist, Framework = Other |
| Build script missing | Собирается main/hw-5 вместо hw-6 |
| API возвращает 503 | Обе переменные заданы в нужном окружении, ключ начинается с sb_secret_, проект Supabase активен, SQL выполнен |
| Health работает, прогнозы нет | Health не обращается к базе; проверьте /api/predictions и Supabase |
| Таблица не найдена | Запустите supabase/schema.sql в правильном проекте |
| После добавления переменных всё ещё 503 | Сделайте новый деплой: старое развёртывание использует прежние настройки |
| Требуется вход в Vercel | Используйте production domain и проверьте Deployment Protection |
| Локально нет облачных записей | npm start использует JSON; для Supabase нужен npm run start:cloud с .env |

Подробности: [Vercel Hobby](https://vercel.com/docs/plans/hobby), [Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js), [ветка production](https://vercel.com/docs/git#production-branch), [Supabase Free](https://supabase.com/pricing), [ключи Supabase](https://supabase.com/docs/guides/api/api-keys), [приостановка и восстановление проекта](https://supabase.com/docs/guides/platform/free-project-pausing).
