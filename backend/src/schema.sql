-- Correo único sin distinguir mayúsculas. El rol predeterminado es USUARIO.
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL,
  correo TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'USUARIO' CHECK (rol IN ('USUARIO', 'ADMINISTRADOR')),
  estado TEXT NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'INACTIVO'))
) STRICT;

-- Cada artículo pertenece a un usuario y tiene modalidad y estado.
CREATE TABLE IF NOT EXISTS publicaciones (
  id INTEGER PRIMARY KEY,
  titulo TEXT NOT NULL,
  descripcion TEXT NOT NULL,
  categoria TEXT NOT NULL,
  modalidad TEXT NOT NULL CHECK (modalidad IN ('DONACION', 'INTERCAMBIO')),
  estado TEXT NOT NULL DEFAULT 'DISPONIBLE' CHECK (estado IN ('DISPONIBLE', 'RESERVADA', 'ENTREGADA', 'CANCELADA')),
  fechaPublicacion TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  usuarioId INTEGER NOT NULL REFERENCES usuarios(id),
  UNIQUE (id, usuarioId)
) STRICT;

-- Relaciona al solicitante con el artículo y conserva el mensaje.
CREATE TABLE IF NOT EXISTS solicitudes (
  id INTEGER PRIMARY KEY,
  publicacionId INTEGER NOT NULL REFERENCES publicaciones(id),
  solicitanteId INTEGER NOT NULL REFERENCES usuarios(id),
  mensaje TEXT NOT NULL,
  fechaSolicitud TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'ACEPTADA', 'RECHAZADA', 'CANCELADA')),
  UNIQUE (id, publicacionId, solicitanteId)
) STRICT;

-- Solo una solicitud pendiente por usuario y publicación.
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_pendiente_unica
  ON solicitudes(publicacionId, solicitanteId) WHERE estado = 'PENDIENTE';
-- Una publicación admite una sola solicitud aceptada.
CREATE UNIQUE INDEX IF NOT EXISTS solicitud_aceptada_unica
  ON solicitudes(publicacionId) WHERE estado = 'ACEPTADA';
-- Estos índices agilizan búsquedas por publicación, solicitante y propietario.
CREATE INDEX IF NOT EXISTS solicitudes_publicacion ON solicitudes(publicacionId);
CREATE INDEX IF NOT EXISTS solicitudes_solicitante ON solicitudes(solicitanteId);
CREATE INDEX IF NOT EXISTS publicaciones_propietario ON publicaciones(usuarioId);

-- Una entrega por publicación y por solicitud.
CREATE TABLE IF NOT EXISTS entregas (
  id INTEGER PRIMARY KEY,
  publicacionId INTEGER NOT NULL UNIQUE,
  solicitudId INTEGER NOT NULL UNIQUE,
  propietarioId INTEGER NOT NULL REFERENCES usuarios(id),
  receptorId INTEGER NOT NULL REFERENCES usuarios(id),
  fechaAcuerdo TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  fechaEntrega TEXT,
  estado TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'COMPLETADA')),
  CHECK (propietarioId <> receptorId),
  -- Solo una entrega completada tiene fecha de entrega.
  CHECK ((estado = 'PENDIENTE' AND fechaEntrega IS NULL) OR (estado = 'COMPLETADA' AND fechaEntrega IS NOT NULL)),
  -- Las claves compuestas vinculan a los participantes con la publicación y la solicitud correctas.
  FOREIGN KEY (publicacionId, propietarioId) REFERENCES publicaciones(id, usuarioId),
  FOREIGN KEY (solicitudId, publicacionId, receptorId) REFERENCES solicitudes(id, publicacionId, solicitanteId)
) STRICT;
