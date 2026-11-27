# ReUse Campus

Plataforma para donar e intercambiar artículos dentro de una comunidad educativa. Los propietarios pueden publicar artículos, revisar solicitudes y confirmar las entregas. Los solicitantes conservan el historial de sus gestiones.

## Integrantes

- [Carlos](https://github.com/devcarlosurd) · Modelo relacional, API de publicaciones, autenticación, administración y catálogo inicial. Rama `carlos/base-y-publicaciones`.
- [Nicolás Echeverría](https://github.com/nico-saplii) · Solicitudes, reserva, entrega, integración Angular y verificación del flujo. Rama `nicolas/solicitudes-y-entregas`.

Asignatura Backend y TDD con Node.js. El proyecto usa Angular 21 con HttpClient, Express 5 con Node.js 24, SQLite por medio de `node:sqlite`, Zod y autenticación con JWT.

## Ejecutar en local

Requisito: Node.js 24 y npm. SQLite se incluye en el runtime de Node. Desde la raíz del repo en PowerShell:

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
Copy-Item backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Si ya tienes `backend/.env`, conserva tus valores locales. Pega el secreto generado en `JWT_SECRET` y crea una contraseña local de entre 8 y 128 caracteres en `DEMO_PASSWORD`. La configuración predeterminada crea `backend/data/reuse-campus.sqlite` y ejecuta el esquema de `backend/src/schema.sql` al iniciar. Para usar otro archivo, ajusta `DB_FILE`. Las rutas relativas de la API se resuelven desde `backend/` cuando usas `npm --prefix backend`.

```powershell
# Datos de demostración en la base configurada
npm.cmd --prefix backend run seed

# Terminal 1
npm.cmd --prefix backend start

# Terminal 2
npm.cmd --prefix frontend start
```

Abre [ReUse Campus](http://127.0.0.1:4200/). Angular reenvía los recursos `/api/**` al servidor local en el puerto 3000 mediante `frontend/proxy.conf.json`. Si cambias `PORT` en el backend, actualiza el destino del proxy. En macOS o Linux usa `npm` y copia el archivo con `cp`.

Los correos demo son `admin@reuse.example`, `ana@reuse.example`, `bruno@reuse.example` y `camila@reuse.example`. La contraseña de demostración es la que definiste localmente al crearlos. El comando conserva los artículos y cuentas existentes, incluidas sus contraseñas. Para comenzar de nuevo en las pruebas, apunta `DB_FILE` a un archivo nuevo y repite el seed.

## Arquitectura y datos

```text
frontend/src/       Angular, formularios, rutas, señales, HttpClient
backend/src/        API Express, sesión, permisos y reglas de negocio
backend/src/schema.sql   Tablas, claves foráneas, restricciones e índices
backend/test/       Pruebas de dominio, integridad, HTTP y persistencia
```

- **Usuario** tiene correo único, hash con scrypt, rol y estado. Un administrador puede activar o desactivar cuentas de usuario sin borrar su historial.
- **Publicación** pertenece a un propietario. El propietario o un administrador pueden editar o cancelar una publicación disponible. La cancelación conserva el registro y rechaza sus solicitudes pendientes.
- **Solicitud** vincula una publicación y un solicitante. SQLite limita a una solicitud pendiente por usuario y publicación y a una sola aceptada por publicación. El solicitante puede cancelar su solicitud pendiente. Solo el propietario puede aceptar o rechazar.
- **Entrega** relaciona una publicación reservada, su solicitud aceptada, propietario y receptor mediante claves foráneas. La confirmación queda a cargo del propietario y conserva fecha e historial.

La aceptación utiliza `BEGIN IMMEDIATE` para serializar escrituras. Dentro de la transacción, acepta una solicitud, rechaza las otras pendientes, reserva el artículo y crea la entrega. Si falla una escritura, se revierten todas. Confirmar la entrega también actualiza las dos filas en una sola transacción. Los datos finalizados se conservan como estados.

## API

Las operaciones protegidas usan `Authorization: Bearer <token>`. Los tokens expiran en dos horas y la API consulta el estado y rol vigentes de la cuenta en cada operación protegida.

| Método y ruta | Acceso y efecto |
|---|---|
| GET `/api/salud` | Disponibilidad de la API |
| POST `/api/auth/registro`, `/api/auth/login` | Cuenta de usuario y sesión |
| GET, PATCH `/api/auth/perfil` | Consulta y actualiza perfil propio |
| GET `/api/usuarios`, PATCH `/api/usuarios/:id` | Administrador. Consulta y cambia estado de cuentas de usuario |
| GET `/api/publicaciones`, `/api/publicaciones/:id` | Catálogo y ficha pública |
| POST `/api/publicaciones` | Usuario autenticado. El servidor asigna el propietario |
| PATCH, DELETE `/api/publicaciones/:id` | Propietario o administrador. Edición o cancelación lógica |
| POST `/api/publicaciones/:id/solicitudes` | Usuario autenticado distinto del propietario. Cuerpo `{ "mensaje": "..." }` |
| GET `/api/solicitudes`, `/api/solicitudes/:id` | Participantes |
| PATCH `/api/solicitudes/:id` | Propietario acepta o rechaza. Solicitante cancela si sigue pendiente |
| GET `/api/entregas`, `/api/entregas/:id` | Participantes |
| PATCH `/api/entregas/:id` | Propietario confirma con `{ "estado": "COMPLETADA" }` |

Errores HTTP principales: 400 para datos inválidos, 401 para sesión inválida, 403 para operación no autorizada, 404 para recurso ausente y 409 para conflictos de estado o duplicados. Angular presenta el mensaje de la API, indica carga y ofrece reintento en el catálogo.

## Pruebas y demostración

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend run build
```

Las pruebas verifican integridad y transacciones SQLite, registro, login y permisos, CRUD de publicaciones, solicitudes repetidas o no autorizadas, reserva, creación y confirmación de entrega, rollback, y persistencia después de reabrir la base. Los casos de solicitudes, reserva y entrega se ejecutaron primero sin la implementación y luego con el código.

El 27 de noviembre de 2026, Codex verificó 12 pruebas automáticas, la compilación de Angular y el flujo contra Express en Chrome. La prueba de navegador usó tres sesiones para publicar, solicitar desde dos cuentas, aceptar, verificar el rechazo de la segunda y confirmar la entrega. También se probó el catálogo en una pantalla de 390 px y se simuló un error de comunicación con la API.

Para demostrar el flujo desde Angular, inicia sesión como Ana y publica un artículo. En dos sesiones distintas, Bruno y Camila abren su ficha y envían solicitudes. Ana acepta una desde **Mi actividad**. Comprueba allí el cambio a **reservada**, el rechazo de la otra solicitud y la **entrega pendiente**. Confirma la entrega, vuelve al detalle y comprueba **entregada**. Prueba el historial al reiniciar Express.

## Uso de IA y autoría

OpenAI Codex implementó, a solicitud del equipo, el esquema SQLite, la API Express, los componentes Angular, las pruebas y esta documentación. También ejecutó la compilación y las pruebas. Las ramas y mensajes de commit indican cómo se distribuyeron los módulos y cuándo se hicieron los avances. Los commits registran el trabajo asistido y sus fechas reales. Cada integrante debe registrar con evidencias qué modificó o revisó personalmente y qué resultados observó en su entorno. Este documento deja esa revisión personal pendiente.
