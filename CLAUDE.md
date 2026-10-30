# InicioSesionBiblioTK — Servicio de autenticación

Parte del sistema BiblioTK (ver `../CLAUDE.md`). Valida credenciales y gestiona la sesión: la cookie `token_acceso` (httpOnly) solo lleva un valor aleatorio y la sesión vive en la tabla `sesiones` de la BD.

- **Puerto:** 3001 (`PORT` en `.env`)
- **Arranque:** `npm run dev` (`node src/app.js`, sin `--watch`: hay que reiniciarlo tras cada cambio). Solo levanta el servidor si `testConnection()` funciona y `asegurarTablaSesiones()` pudo crear/revisar la tabla `sesiones`.
- **Docker:** `Dockerfile` (node:24-alpine, solo dependencias de producción, usuario `node`, sin `.env`: la configuración llega por variables de entorno). `APP_*_URL` puede llevar subruta: detrás del gateway, `http://localhost:8080/lector/`. Se orquesta desde `../InfraBiblioTK` (Compose y Kubernetes).
- **Dependencias clave:** express 5, mysql2, bcrypt, cookie-parser, cors. `jsonwebtoken` sigue en `package.json`, pero ya no se usa.
- **Variables:** `DB_*`, `ALLOWED_ORIGIN_*` (orígenes de CORS, sin valores por defecto) y, opcionales, `APP_USUARIO_URL`, `APP_ADMIN_URL` y `APP_SUPERADMIN_URL` (la app de cada rol; por defecto `http://localhost:5173`, `5174` y `5175`), `NOTIFICACIONES_URL` (por defecto `http://localhost:3006/NotificacionesBiblioTK`), `NOTIFICACIONES_CLAVE`, `COOKIE_SECURE` (`true` = cookie solo por HTTPS) y `SUPERADMIN_EMAIL` / `SUPERADMIN_CONTRASENA` / `SUPERADMIN_USUARIO` (superadmin inicial). `JWT_SECRET` ya no se usa.

## Estructura

- `src/app.js` — express + `cookieParser()` + CORS con `credentials: true` + `Cache-Control: no-store` en todas las respuestas + router en `/BiblioTK`
- `src/config/db.js` — pool mysql2 y `testConnection()`
- `src/config/esquema.js` — `CREATE TABLE IF NOT EXISTS sesiones` al arrancar
- `src/config/superadminInicial.js` — al arrancar, si `SUPERADMIN_EMAIL` y `SUPERADMIN_CONTRASENA` existen y no hay **ningún** superadmin, crea esa cuenta (bcrypt). Si el correo o el usuario ya existen, no la crea ni promueve la existente. Un fallo se registra y no detiene el arranque
- `src/config/apps.js` — `destinoDelRol(rol)`: URL de inicio de la app de cada rol (`/HomeUser`, `/HomeAdmin`, `/HomeSuperAdmin`)
- `src/utils/sesiones.js` — `crearSesion`, `buscarSesion`, `cerrarSesion`, `hashToken`
- `src/utils/notificaciones.js` — `avisarCierreDeSesion(tokenHash)`: al cerrar sesión, NotificacionesBiblioTK corta los sockets abiertos con esa cookie (solo viaja el hash; sin esperar respuesta)
- `src/router/routerBiblioTK.js`
- `src/controllers/login.js` — `Login`, `getCurrentSession`, `Logout`

## Endpoints

| Método | Ruta | Controlador | Descripción |
|---|---|---|---|
| GET | `/BiblioTK/healthLogin` | inline | Health check |
| POST | `/BiblioTK/Login` | `Login` | Body `{ email, contrasena, recordarme }` → crea la sesión, deja la cookie y responde `{ message, destino }` (URL de la app de la cuenta). Credenciales inválidas → 401 |
| GET | `/BiblioTK/Sesion` | `getCurrentSession` | `{ authenticated: true, user: { email }, destino }` o 401 (si la cookie no corresponde a una sesión viva, además la borra) |
| POST | `/BiblioTK/Logout` | `Logout` | Borra la cookie **y** la fila de `sesiones`, y avisa a NotificacionesBiblioTK para cortar los sockets de esa sesión |

## Sesión

- **Cookie `token_acceso`:** 32 bytes aleatorios (base64url, 43 caracteres), sin datos adentro. `httpOnly` (el JS del front no la puede leer: `document.cookie` no la muestra), `sameSite: "lax"` (detrás del gateway todo es un solo origen) y `secure` según `COOKIE_SECURE` (`true` en el servidor con HTTPS; por defecto `false`). Las herramientas del navegador siempre listan las cookies: lo que importa es que el valor no dice nada y deja de servir al cerrar sesión.
- **Tabla `sesiones`:** `usuario_id` → `usuarios` (`ON DELETE CASCADE`), `token_hash` (SHA-256 del valor de la cookie, UNIQUE: una copia de la tabla no sirve como cookie), `creada`, `expira`. Perfil, Materiales y Préstamos buscan ahí la sesión en cada petición (`verificarSesion`) junto con el `email` y el `rol` actuales de `usuarios`. Cada login borra de paso las sesiones vencidas.
- **El rol no sale del servidor:** ni en la cookie ni en las respuestas. `Login` y `/Sesion` devuelven `destino` y cada app compara ese origen con el suyo para saber si la cuenta puede entrar.
- **Sin caché:** todas las respuestas llevan `Cache-Control: no-store`. Antes, al volver con "atrás" después de cerrar sesión, Chrome reutilizaba la respuesta vieja de `/Sesion` (200) y la app se mostraba como si la sesión siguiera abierta.
- **Duración:** 30 días con o sin `recordarme`; la cookie (`maxAge`) y `expira` usan el mismo valor.

## Problemas conocidos

- `recordarme` no cambia la duración: las dos ramas del ternario valen 30 días.
