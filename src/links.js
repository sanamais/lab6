import { randomInt } from 'node:crypto';
import { Router } from 'express';
import db from './db.js';
import { ApiError } from './errors.js';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:8080';
const CODE_RE = /^[A-Za-z0-9_-]{4,32}$/;
const RESERVED = ['api', 'docs', 'health']; // шляхи самого сервера
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const CODE_LENGTH = 6;
const MAX_ATTEMPTS = 5;
const UNIQUE_VIOLATION = '23505'; // код помилки PostgreSQL

function generateCode() {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

// Рядок із бази -> об'єкт відповіді API
function toLink(row) {
  return {
    code: row.code,
    shortUrl: `${BASE_URL}/${row.code}`,
    url: row.url,
    clicks: row.clicks,
    createdAt: row.created_at,
  };
}

// Тіло має бути JSON-об'єктом лише з дозволеними полями
function checkBody(body, allowed, required) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new ApiError(400, 'INVALID_BODY', 'Тіло запиту має бути JSON-об\'єктом (Content-Type: application/json)');
  }
  const extra = Object.keys(body).filter((key) => !allowed.includes(key));
  if (extra.length) {
    throw new ApiError(400, 'INVALID_BODY', `Недозволені поля: ${extra.join(', ')}`);
  }
  for (const key of required) {
    if (body[key] === undefined) throw new ApiError(400, 'INVALID_BODY', `Відсутнє поле ${key}`);
  }
}

function checkUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ApiError(400, 'INVALID_URL', 'Поле url має бути абсолютною адресою');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new ApiError(400, 'INVALID_URL', 'Дозволені лише адреси http і https');
  }
  if (value.length > 2048) {
    throw new ApiError(400, 'INVALID_URL', 'Адреса довша за 2048 символів');
  }
  if (url.origin === new URL(BASE_URL).origin) {
    throw new ApiError(400, 'INVALID_URL', 'Не можна скорочувати адреси самого сервісу');
  }
}

function checkAlias(alias) {
  if (typeof alias !== 'string' || !CODE_RE.test(alias)) {
    throw new ApiError(400, 'INVALID_ALIAS', 'alias: 4–32 символи, лише латинські літери, цифри, _ і -');
  }
  if (RESERVED.includes(alias.toLowerCase())) {
    throw new ApiError(409, 'ALIAS_TAKEN', `Код ${alias} зарезервований сервісом`);
  }
}

async function findLink(code) {
  const row = await db.oneOrNone('SELECT * FROM links WHERE code = $1', [code]);
  if (!row) throw new ApiError(404, 'NOT_FOUND', `Посилання ${code} не існує`);
  return row;
}

const insert = (code, url) =>
  db.one('INSERT INTO links (code, url) VALUES ($1, $2) RETURNING *', [code, url]);

export const api = Router();

// Створити посилання
api.post('/links', async (req, res) => {
  checkBody(req.body, ['url', 'alias'], ['url']);
  const { url, alias } = req.body;
  checkUrl(url);

  let row;
  if (alias !== undefined) {
    checkAlias(alias);
    try {
      row = await insert(alias, url);
    } catch (err) {
      if (err.code === UNIQUE_VIOLATION) throw new ApiError(409, 'ALIAS_TAKEN', `Код ${alias} уже зайнятий`);
      throw err;
    }
  } else {
    // випадковий код; при збігу пробуємо ще раз
    for (let attempt = 1; !row; attempt++) {
      const code = generateCode();
      if (RESERVED.includes(code.toLowerCase())) continue;
      try {
        row = await insert(code, url);
      } catch (err) {
        if (err.code !== UNIQUE_VIOLATION || attempt === MAX_ATTEMPTS) throw err;
      }
    }
  }

  res.status(201).location(`/api/links/${row.code}`).json(toLink(row));
});

// Перелік усіх посилань
api.get('/links', async (req, res) => {
  const rows = await db.any('SELECT * FROM links ORDER BY created_at DESC');
  res.json(rows.map(toLink));
});

// Інформація про одне посилання
api.get('/links/:code', async (req, res) => {
  res.json(toLink(await findLink(req.params.code)));
});

// Змінити оригінальну адресу
api.patch('/links/:code', async (req, res) => {
  checkBody(req.body, ['url'], ['url']);
  checkUrl(req.body.url);
  const row = await db.oneOrNone(
    'UPDATE links SET url = $2 WHERE code = $1 RETURNING *',
    [req.params.code, req.body.url],
  );
  if (!row) throw new ApiError(404, 'NOT_FOUND', `Посилання ${req.params.code} не існує`);
  res.json(toLink(row));
});

// Видалити посилання
api.delete('/links/:code', async (req, res) => {
  const result = await db.result('DELETE FROM links WHERE code = $1', [req.params.code]);
  if (result.rowCount === 0) throw new ApiError(404, 'NOT_FOUND', `Посилання ${req.params.code} не існує`);
  res.status(204).end();
});

// Перехід за коротким посиланням (поза API)
export async function redirect(req, res) {
  // лічильник збільшується в тому самому запиті, що й читання адреси
  const row = await db.oneOrNone(
    'UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url',
    [req.params.code],
  );
  if (!row) throw new ApiError(404, 'NOT_FOUND', `Посилання ${req.params.code} не існує`);
  res.redirect(302, row.url);
}
