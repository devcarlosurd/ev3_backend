import { z } from 'zod';
import { id, HttpError, parse } from './errors.mjs';

const update = z.strictObject({ estado: z.enum(['ACTIVO', 'INACTIVO']) });
const fields = 'id, nombre, correo, rol, estado';

export function addUsers(router, db, auth) {
  const get = db.prepare(`SELECT ${fields} FROM usuarios WHERE id = ?`);
  const permitted = [auth.required, auth.administrator];
  router.get('/usuarios', ...permitted, (_req, res) => {
    res.json(db.prepare(`SELECT ${fields} FROM usuarios ORDER BY nombre, id`).all());
  });
  router.patch('/usuarios/:id', ...permitted, (req, res) => {
    const userId = id(req.params.id);
    const { estado } = parse(update, req.body);
    const user = get.get(userId);
    if (!user) throw new HttpError(404, 'Usuario no encontrado.');
    if (user.rol === 'ADMINISTRADOR') throw new HttpError(403, 'Solo se pueden moderar cuentas de usuario.');
    db.prepare('UPDATE usuarios SET estado = ? WHERE id = ?').run(estado, userId);
    res.json(get.get(userId));
  });
}
