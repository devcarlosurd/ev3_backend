import express from 'express';
import { HttpError, id } from './errors.mjs';
import { findPublication, listPublications } from './publications.mjs';
import { createAuth } from './auth.mjs';
import { addPublicationActions } from './publication-actions.mjs';
import { addUsers } from './users.mjs';
import { addWorkflowRoutes } from './workflow-routes.mjs';

export function createApp(db, { secret = process.env.JWT_SECRET } = {}) {
  const app = express();
  const auth = createAuth(db, secret);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  const api = express.Router();
  api.get('/salud', (_req, res) => res.json({ estado: 'ok' }));
  api.get('/publicaciones', (_req, res) => res.json(listPublications(db)));
  api.get('/publicaciones/:id', (req, res) => res.json(findPublication(db, id(req.params.id))));
  api.post('/auth/registro', auth.register);
  api.post('/auth/login', auth.login);
  api.get('/auth/perfil', auth.required, auth.profile);
  api.patch('/auth/perfil', auth.required, auth.updateProfile);
  addPublicationActions(api, db, auth);
  addUsers(api, db, auth);
  addWorkflowRoutes(api, db, auth);
  app.use('/api', api);
  app.use((_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada.')));
  app.use((error, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ mensaje: error.message });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'El cuerpo debe ser JSON válido.' });
    if (error.type === 'entity.too.large') return res.status(413).json({ mensaje: 'El cuerpo supera el tamaño permitido.' });
    if (error.errcode === 5) return res.status(503).json({ mensaje: 'La base está ocupada. Vuelve a intentar.' });
    console.error(error);
    return res.status(500).json({ mensaje: 'Ocurrió un error en el servidor.' });
  });
  return app;
}
