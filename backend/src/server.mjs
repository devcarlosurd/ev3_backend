import { createApp } from './app.mjs';
import { openDatabase } from './db.mjs';

const port = Number(process.env.PORT || 3000);
const db = openDatabase();
const server = createApp(db).listen(port, '127.0.0.1', () => {
  console.log(`ReUse Campus disponible en http://127.0.0.1:${port}/api`);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.close()));
}
