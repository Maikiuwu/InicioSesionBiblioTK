import pool from "../config/db.js";
import bcrypt from "bcrypt";
import "dotenv/config";
import { destinoDelRol } from "../config/apps.js";
import { avisarCierreDeSesion } from "../utils/notificaciones.js";
import {
  buscarSesion,
  cerrarSesion,
  COOKIE_SESION,
  crearSesion,
  hashToken,
} from "../utils/sesiones.js";

// httpOnly: el JavaScript del front no puede leer la cookie (document.cookie no la muestra).
// COOKIE_SECURE=true cuando el sitio va por HTTPS (servidor detrás de Cloudflare): el navegador no
// la manda por HTTP. sameSite "lax" alcanza porque detrás del gateway todo es un solo origen
const opcionesCookie = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "lax",
};

export async function Login(req, res) {
  try {
    const { email, contrasena, recordarme } = req.body;

    const [usuarios] = await pool.query(
      "SELECT id, email, password, rol FROM usuarios WHERE email = ? LIMIT 1",
      [email]
    );

    const usuario = usuarios[0];

    const isMatch = usuario
      ? await bcrypt.compare(contrasena, usuario.password)
      : false;

    if (!isMatch) {
      return res.status(401).json({
        message: "Credenciales inválidas",
      });
    }

    const duracionSesion = recordarme
      ? 30 * 24 * 60 * 60 * 1000
      : 30 * 24 * 60 * 60 * 1000;

    // El token se guarda (con hash) en la tabla sesiones: la cookie no lleva ni el correo ni el rol
    const token = await crearSesion(usuario.id, duracionSesion);

    res.cookie(COOKIE_SESION, token, {
      ...opcionesCookie,
      maxAge: duracionSesion,
    });

    // Solo la URL de la app que le toca a la cuenta: el rol no viaja al front
    return res.status(200).json({
      message: "Inicio de sesión exitoso",
      destino: destinoDelRol(usuario.rol),
    });
  } catch (error) {
    console.error("Error al iniciar sesión:", error);

    return res.status(500).json({
      message: "Error interno del servidor",
    });
  }
}

export async function getCurrentSession(req, res) {
  const token = req.cookies[COOKIE_SESION];

  if (!token) {
    return res.status(401).json({
      message: "No hay una sesión activa",
    });
  }

  try {
    const sesion = await buscarSesion(token);

    if (!sesion) {
      // Sesión cerrada, vencida o de antes del cambio (JWT): la cookie ya no sirve
      res.clearCookie(COOKIE_SESION, opcionesCookie);

      return res.status(401).json({
        message: "La sesión expiró",
      });
    }

    // Cada app compara el origen de "destino" con el suyo para saber si la cuenta puede entrar
    return res.status(200).json({
      authenticated: true,
      user: { email: sesion.email },
      destino: destinoDelRol(sesion.rol),
    });
  } catch (error) {
    console.error("Error al consultar la sesión:", error);

    return res.status(500).json({
      message: "Error interno del servidor",
    });
  }
}

export async function Logout(req, res) {
  const token = req.cookies[COOKIE_SESION];
  res.clearCookie(COOKIE_SESION, opcionesCookie);

  try {
    // Se borra la sesión en la BD: aunque alguien haya copiado la cookie, ya no sirve
    await cerrarSesion(token);

    if (typeof token === "string" && token) avisarCierreDeSesion(hashToken(token));

    return res.status(200).json({
      message: "Sesión cerrada correctamente",
    });
  } catch (error) {
    console.error("Error al cerrar sesión:", error);

    return res.status(500).json({
      message: "Error interno del servidor",
    });
  }
}
