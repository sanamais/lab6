import { readFile } from 'node:fs/promises';
import express from 'express';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yaml';
import db from './db.js';
import { api, redirect } from './links.js';
import { ApiError, sendError } from './errors.js';

// Специфікацію читаємо з файлу під час запуску — вона не дублюється в коді
const spec = YAML.parse(await readFile(new URL('../openapi.yaml', import.meta.url), 'utf8'));

const app = express();

app.use(express.json());

app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));

app.get('/health', async (req, res) => {
  try {
    await db.one('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.use('/api', api);

// Невідомі шляхи API не мають потрапити в перехід за кодом
app.use('/api', (req, res) => sendError(res, 404, 'NOT_FOUND', 'Такої операції немає'));

app.get('/:code', redirect);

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
