import 'dotenv/config';

// app імпортуємо після dotenv, щоб змінні з .env уже були в process.env
const { default: app } = await import('./app.js');

const port = Number(process.env.PORT ?? 8080);

app.listen(port, (err) => {
  if (err) throw err;
  console.log(`Сервер працює: http://localhost:${port}`);
});
