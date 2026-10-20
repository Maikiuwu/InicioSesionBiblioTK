// Cada rol tiene su propia app. El servidor decide a cuál va cada cuenta y al front solo le
// entrega la URL de destino: el rol no sale de aquí (ni en la cookie ni en las respuestas)
const appsPorRol = {
  usuario: { variable: "APP_USUARIO_URL", porDefecto: "http://localhost:5173", inicio: "/HomeUser" },
  admin: { variable: "APP_ADMIN_URL", porDefecto: "http://localhost:5174", inicio: "/HomeAdmin" },
  superadmin: {
    variable: "APP_SUPERADMIN_URL",
    porDefecto: "http://localhost:5175",
    inicio: "/HomeSuperAdmin",
  },
};

export function destinoDelRol(rol) {
  const app = appsPorRol[rol];

  if (!app) return null;

  // La ruta se resuelve sobre el origen: da igual si la variable trae "/" final o alguna ruta
  const base = process.env[app.variable]?.trim() || app.porDefecto;
  return new URL(app.inicio, base).toString();
}
