import express from 'express';
import db from './db.js';
import { ApiError, sendError } from './errors.js';

const app = express();

app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await db.one('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.use((req, res) => sendError(res, 404, 'NOT_FOUND', 'Сторінку не знайдено'));

// Обробник помилок — завжди 4 параметри
app.use((err, req, res, next) => {
  if (err instanceof ApiError) return sendError(res, err.status, err.error, err.message);
  if (err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Тіло запиту не є коректним JSON');
  }
  console.error(err);
  sendError(res, 500, 'INTERNAL', 'Внутрішня помилка сервера');
});

export default app;
