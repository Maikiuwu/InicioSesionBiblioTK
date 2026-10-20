import { createHash, randomBytes } from "node:crypto";
import pool from "../config/db.js";

export const COOKIE_SESION = "token_acceso";

// En la tabla solo queda el hash; los demás servicios lo calculan igual para buscar la sesión
export function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// El valor de la cookie son 32 bytes aleatorios, sin datos adentro (ni id, ni correo, ni rol)
export async function crearSesion(usuarioId, duracionMs) {
  const token = randomBytes(32).toString("base64url");

  // De paso se limpian las sesiones vencidas
  await pool.query("DELETE FROM sesiones WHERE expira <= NOW()");
  await pool.query(
    "INSERT INTO sesiones (usuario_id, token_hash, expira) VALUES (?, ?, NOW() + INTERVAL ? SECOND)",
    [usuarioId, hashToken(token), Math.floor(duracionMs / 1000)],
  );

  return token;
}

// cookie-parser puede devolver un objeto (cookies "j:..."): solo se acepta un texto
export async function buscarSesion(token) {
  if (typeof token !== "string" || !token) return null;

  const [filas] = await pool.query(
    `SELECT u.id, u.email, u.rol FROM sesiones s
     JOIN usuarios u ON u.id = s.usuario_id
     WHERE s.token_hash = ? AND s.expira > NOW()
     LIMIT 1`,
    [hashToken(token)],
  );

  return filas[0] ?? null;
}

export async function cerrarSesion(token) {
  if (typeof token !== "string" || !token) return;

  await pool.query("DELETE FROM sesiones WHERE token_hash = ?", [hashToken(token)]);
}
