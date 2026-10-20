// Cada rol tiene su propia app. El servidor decide a cuál va cada cuenta y al front solo le
// entrega la URL de destino: el rol no sale de aquí (ni en la cookie ni en las respuestas)
const appsPorRol = {
  usuario: { variable: "APP_USUARIO_URL", porDefecto: "http://localhost:5173", inicio: "HomeUser" },
  admin: { variable: "APP_ADMIN_URL", porDefecto: "http://localhost:5174", inicio: "HomeAdmin" },
  superadmin: {
    variable: "APP_SUPERADMIN_URL",
    porDefecto: "http://localhost:5175",
    inicio: "HomeSuperAdmin",
  },
};

export function destinoDelRol(rol) {
  const app = appsPorRol[rol];

  if (!app) return null;

  // La variable es la raíz de la app: un origen en desarrollo (http://localhost:5173) o una
  // subruta detrás del gateway (http://localhost:8080/lector/). La página de inicio va debajo
  const base = process.env[app.variable]?.trim() || app.porDefecto;
  return new URL(app.inicio, base.endsWith("/") ? base : `${base}/`).toString();
}
