import express from 'express';
import { HttpError, id } from './errors.mjs';
import { findPublication, listPublications } from './publications.mjs';
import { createAuth } from './auth.mjs';
import { addPublicationActions } from './publication-actions.mjs';
import { addUsers } from './users.mjs';
import { addWorkflowRoutes } from './workflow-routes.mjs';

// Arma Express con una base inyectada para poder probar la API.
export function createApp(db, { secret = process.env.JWT_SECRET } = {}) {
  const app = express();
  const auth = createAuth(db, secret);
  app.disable('x-powered-by');
  // Lee cuerpos JSON de hasta 32 KB.
  app.use(express.json({ limit: '32kb' }));
  const api = express.Router();
  // Comprueba que el servidor responde.
  api.get('/salud', (_req, res) => res.json({ estado: 'ok' }));
  // El catálogo y el detalle son públicos.
  api.get('/publicaciones', (_req, res) => res.json(listPublications(db)));
  api.get('/publicaciones/:id', (req, res) => res.json(findPublication(db, id(req.params.id))));
  // Registro y login son públicos. El perfil exige sesión.
  api.post('/auth/registro', auth.register);
  api.post('/auth/login', auth.login);
  api.get('/auth/perfil', auth.required, auth.profile);
  api.patch('/auth/perfil', auth.required, auth.updateProfile);
  // Registra las rutas de escritura, administración y entregas.
  addPublicationActions(api, db, auth);
  addUsers(api, db, auth);
  addWorkflowRoutes(api, db, auth);
  // Agrupa todos los endpoints bajo /api.
  app.use('/api', api);
  app.use((_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada.')));
  // Convierte errores en respuestas JSON con su código HTTP.
  app.use((error, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ mensaje: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'El cuerpo debe ser JSON válido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ mensaje: 'El cuerpo supera el tamaño permitido.' });
    // Si SQLite está ocupado devuelve 503 para reintentar.
    if (error.errcode === 5) return res.status(503).json({ mensaje: 'La base está ocupada. Vuelve a intentar.' });
    console.error(error);
    return res.status(500).json({ mensaje: 'Ocurrió un error en el servidor.' });
  });
  return app;
}
