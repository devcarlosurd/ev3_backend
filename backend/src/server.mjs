import { createApp } from './app.mjs';
import { openDatabase } from './db.mjs';

// Toma el puerto del entorno o usa 3000.
const port = Number(process.env.PORT || 3000);
const db = openDatabase();
// Inicia la API local con la base abierta.
const server = createApp(db).listen(port, '127.0.0.1', () => {
  console.log(`ReUse Campus disponible en http://127.0.0.1:${port}/api`);
});
// Al detener Express, cierra también SQLite.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.close()));
}
