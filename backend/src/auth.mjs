import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { HttpError, parse } from './errors.mjs';

const derive = promisify(scrypt);
// Zod valida los campos y normaliza el correo.
const name = z.string().trim().min(2, 'Ingresa al menos 2 caracteres.').max(100);
const email = z.string().trim().toLowerCase().max(180).pipe(z.email('Ingresa un correo válido.'));
const password = z.string().min(8, 'Usa al menos 8 caracteres.').max(128);
// Los esquemas estrictos rechazan campos extra como rol.
const registration = z.strictObject({ nombre: name, correo: email, password });
const credentials = z.strictObject({ correo: email, password });
const profile = z.strictObject({ nombre: name });
const publicFields = 'id, nombre, correo, rol, estado';
// Permite comprobar un hash de relleno cuando el correo no existe.
const padding = `${randomBytes(16).toString('hex')}:${randomBytes(64).toString('hex')}`;

export async function hashPassword(value) {
  // Genera una sal aleatoria para cada contraseña.
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(value, salt, 64);
  return salt + ':' + hash.toString('hex');
}

async function verifyPassword(value, encoded) {
  // Recupera la sal y deriva otra vez el hash con scrypt.
  const [salt, expected] = encoded.split(':');
  const actual = await derive(value, salt, 64);
  const bytes = Buffer.from(expected, 'hex');
  // Compara buffers del mismo tamaño en tiempo constante.
  return actual.length === bytes.length && timingSafeEqual(actual, bytes);
}

export function createAuth(db, secret) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('Configura JWT_SECRET con al menos 32 bytes en backend/.env.');
  }
  // Selecciona los datos públicos de la cuenta.
  const getUser = db.prepare(`SELECT ${publicFields} FROM usuarios WHERE id = ?`);
  return {
    async register(req, res) {
      const data = parse(registration, req.body);
      const hash = await hashPassword(data.password);
      // SQLite asigna los valores predeterminados de rol y estado.
      const result = db.prepare('INSERT INTO usuarios(nombre, correo, password) VALUES (?, ?, ?) ON CONFLICT(correo) DO NOTHING')
        .run(data.nombre, data.correo, hash);
      // Si el correo existe, el INSERT no inserta y se devuelve 409.
      if (!result.changes) throw new HttpError(409, 'Ese correo ya está registrado.');
      res.status(201).json(getUser.get(result.lastInsertRowid));
    },
    async login(req, res) {
      const data = parse(credentials, req.body);
      const user = db.prepare('SELECT * FROM usuarios WHERE correo = ?').get(data.correo);
      const valid = await verifyPassword(data.password, user?.password ?? padding);
      if (!valid || user?.estado !== 'ACTIVO') throw new HttpError(401, 'Correo, contraseña o estado de cuenta incorrectos.');
      // Firma el JWT con el ID como sub y vigencia de dos horas.
      const token = jwt.sign({}, secret, { subject: String(user.id), algorithm: 'HS256', expiresIn: '2h' });
      res.json({ token, usuario: getUser.get(user.id) });
    },
    required(req, _res, next) {
      // Lee el token del encabezado Authorization.
      const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
      if (!match) throw new HttpError(401, 'Inicia sesión para continuar.');
      let claims;
      try {
        claims = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
      } catch {
        throw new HttpError(401, 'La sesión expiró o no es válida.');
      }
      // Consulta el estado vigente de la cuenta en cada petición.
      const user = getUser.get(Number(claims.sub));
      if (user?.estado !== 'ACTIVO') throw new HttpError(401, 'La cuenta no está activa.');
      // Deja la cuenta disponible para los siguientes handlers.
      req.user = user;
      next();
    },
    // Un usuario autenticado sin rol administrador recibe 403.
    administrator(req, _res, next) {
      if (req.user.rol !== 'ADMINISTRADOR') throw new HttpError(403, 'Esta acción requiere el rol administrador.');
      next();
    },
    profile(req, res) {
      res.json(req.user);
    },
    // Cada usuario puede cambiar el nombre de su propia cuenta.
    updateProfile(req, res) {
      const data = parse(profile, req.body);
      db.prepare('UPDATE usuarios SET nombre = ? WHERE id = ?').run(data.nombre, req.user.id);
      res.json(getUser.get(req.user.id));
    },
  };
}
