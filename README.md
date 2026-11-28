# Сервіс скорочення посилань (ЛР6)

Express.js 5 + PostgreSQL у Docker. API описане в `openapi.yaml`.

## Запуск

1. Встановіть Docker Desktop і запустіть його.
2. Склонуйте репозиторій і перейдіть у теку проєкту.
3. Створіть файл `.env` з прикладу і задайте власний пароль:
   ```bash
   cp .env.sample .env
   ```
4. Запустіть сервер і базу:
   ```bash
   docker compose up --build
   ```

## Адреси

| Адреса | Що там |
|---|---|
| http://localhost:8080/docs | документація Swagger UI |
| http://localhost:8080/health | стан сервера і бази |
| http://localhost:8080/api/links | API посилань |
| http://localhost:8080/{code} | перехід за коротким посиланням |

## Зупинка

```bash
docker compose down            # дані зберігаються
docker compose down --volumes  # дані видаляються
```
