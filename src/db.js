import pgPromise from 'pg-promise';

const pgp = pgPromise();

const db = pgp({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.POSTGRES_DB,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  connectionTimeoutMillis: 3000, // не чекати вічно, якщо бази немає
});

export default db;
