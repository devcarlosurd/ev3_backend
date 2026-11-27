import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { HttpError, parse } from './errors.mjs';

const derive = promisify(scrypt);
const name = z.string().trim().min(2, 'Ingresa al menos 2 caracteres.').max(100);
const email = z.string().trim().toLowerCase().max(180).pipe(z.email('Ingresa un correo válido.'));
const password = z.string().min(8, 'Usa al menos 8 caracteres.').max(128);
const registration = z.strictObject({ nombre: name, correo: email, password });
const credentials = z.strictObject({ correo: email, password });
const profile = z.strictObject({ nombre: name });
const publicFields = 'id, nombre, correo, rol, estado';
const padding = `${randomBytes(16).toString('hex')}:${randomBytes(64).toString('hex')}`;

export async function hashPassword(value) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(value, salt, 64);
  return salt + ':' + hash.toString('hex');
}

async function verifyPassword(value, encoded) {
  const [salt, expected] = encoded.split(':');
  const actual = await derive(value, salt, 64);
  const bytes = Buffer.from(expected, 'hex');
  return actual.length === bytes.length && timingSafeEqual(actual, bytes);
}

export function createAuth(db, secret) {
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('Configura JWT_SECRET con al menos 32 bytes en backend/.env.');
  }
  const getUser = db.prepare(`SELECT ${publicFields} FROM usuarios WHERE id = ?`);
  return {
    async register(req, res) {
      const data = parse(registration, req.body);
      const hash = await hashPassword(data.password);
      const result = db.prepare('INSERT INTO usuarios(nombre, correo, password) VALUES (?, ?, ?) ON CONFLICT(correo) DO NOTHING')
        .run(data.nombre, data.correo, hash);
      if (!result.changes) throw new HttpError(409, 'Ese correo ya está registrado.');
      res.status(201).json(getUser.get(result.lastInsertRowid));
    },
    async login(req, res) {
      const data = parse(credentials, req.body);
      const user = db.prepare('SELECT * FROM usuarios WHERE correo = ?').get(data.correo);
      const valid = await verifyPassword(data.password, user?.password ?? padding);
      if (!valid || user?.estado !== 'ACTIVO') throw new HttpError(401, 'Correo, contraseña o estado de cuenta incorrectos.');
      const token = jwt.sign({}, secret, { subject: String(user.id), algorithm: 'HS256', expiresIn: '2h' });
      res.json({ token, usuario: getUser.get(user.id) });
    },
    required(req, _res, next) {
      const match = /^Bearer (\S+)$/i.exec(req.get('authorization') || '');
      if (!match) throw new HttpError(401, 'Inicia sesión para continuar.');
      let claims;
      try {
        claims = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
      } catch {
        throw new HttpError(401, 'La sesión expiró o no es válida.');
      }
      const user = getUser.get(Number(claims.sub));
      if (user?.estado !== 'ACTIVO') throw new HttpError(401, 'La cuenta no está activa.');
      req.user = user;
      next();
    },
    administrator(req, _res, next) {
      if (req.user.rol !== 'ADMINISTRADOR') throw new HttpError(403, 'Esta acción requiere el rol administrador.');
      next();
    },
    profile(req, res) {
      res.json(req.user);
    },
    updateProfile(req, res) {
      const data = parse(profile, req.body);
      db.prepare('UPDATE usuarios SET nombre = ? WHERE id = ?').run(data.nombre, req.user.id);
      res.json(getUser.get(req.user.id));
    },
  };
}
