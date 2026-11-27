import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

// Lee el esquema con una ruta relativa a este archivo.
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');

export function openDatabase(file = process.env.DB_FILE || './data/reuse-campus.sqlite') {
  // Crea la carpeta para SQLite en disco. Las pruebas pueden usar memoria.
  if (file !== ':memory:') mkdirSync(dirname(resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  // Activa las claves foráneas, espera hasta cinco segundos por bloqueos y configura WAL.
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;');
  // Crea tablas e índices si todavía no existen.
  db.exec(schema);
  return db;
}

export function transaction(db, work) {
  // Abre la transacción y toma el bloqueo de escritura antes de validar.
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    // Confirma juntas las escrituras del bloque.
    db.exec('COMMIT');
    return result;
  } catch (error) {
    // Revierte todas las escrituras si una operación falla.
    db.exec('ROLLBACK');
    throw error;
  }
}
