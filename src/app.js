import 'dotenv/config';
import express from 'express';
import routerBiblioTK from './router/routerBiblioTK.js';
import { testConnection } from './config/db.js';
import { asegurarTablaSesiones } from './config/esquema.js';
import { asegurarSuperadminInicial } from './config/superadminInicial.js';
import cors from 'cors';
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json());
app.use(cookieParser());

const allowedOrigins = Object.entries(process.env)
  .filter(([key, value]) => key.startsWith('ALLOWED_ORIGIN_') && value)
  .map(([, origin]) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);;

// Nada de lo que responde este servicio puede quedar en la caché del navegador: al volver con
// "atrás" después de cerrar sesión, Chrome reutilizaba la respuesta vieja de /Sesion (200) y la
// app se mostraba como si la sesión siguiera abierta
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

app.use('/BiblioTK', routerBiblioTK);

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    await testConnection();
    await asegurarTablaSesiones();
    await asegurarSuperadminInicial();
    app.listen(PORT, () => {
      console.log(`Servidor corriendo en el puerto ${PORT}`);
    });
  } catch {
    process.exitCode = 1;
  }
}

startServer();
