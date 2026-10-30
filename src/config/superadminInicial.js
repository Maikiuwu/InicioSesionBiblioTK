import bcrypt from "bcrypt";
import pool from "./db.js";

// El registro solo crea lectores: sin esto, una BD nueva no tiene quién administre las cuentas.
// Si SUPERADMIN_EMAIL y SUPERADMIN_CONTRASENA están definidas y no hay ningún superadmin, se crea
// uno al arrancar. La contraseña la pone quien administra el servidor en su .env: nunca va en el
// código ni en el repositorio. Si ya hay un superadmin, no se toca nada
export async function asegurarSuperadminInicial() {
  const email = process.env.SUPERADMIN_EMAIL?.trim();
  const contrasena = process.env.SUPERADMIN_CONTRASENA;
  const nombreusuario = process.env.SUPERADMIN_USUARIO?.trim() || "superadmin";

  if (!email || !contrasena) return;

  try {
    if (contrasena.length < 8) {
      console.warn("Superadmin inicial: SUPERADMIN_CONTRASENA debe tener al menos 8 caracteres");
      return;
    }

    const [[{ total }]] = await pool.query(
      "SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'superadmin'",
    );
    if (total > 0) return;

    // Una cuenta con ese correo ya registrada (con la contraseña de quien se registró) no se promueve:
    // en un sitio público, cualquiera podría registrarse antes con ese correo y quedar de superadmin
    const [existentes] = await pool.query(
      "SELECT id FROM usuarios WHERE email = ? OR nombreusuario = ? LIMIT 1",
      [email, nombreusuario],
    );
    if (existentes.length) {
      console.warn(
        `Superadmin inicial: ya existe una cuenta con ${email} o ${nombreusuario}; no se crea`,
      );
      return;
    }

    const hash = await bcrypt.hash(contrasena, 10);
    await pool.query(
      `INSERT INTO usuarios
        (nombres, apellidos, email, cc, password, rol, fecharegistro, activo, celular, nombreusuario)
        VALUES (?, ?, ?, '', ?, 'superadmin', NOW(), 1, '', ?)`,
      [
        process.env.SUPERADMIN_NOMBRES?.trim() || "Super",
        process.env.SUPERADMIN_APELLIDOS?.trim() || "Administrador",
        email,
        hash,
        nombreusuario,
      ],
    );
    console.log(`Superadmin inicial creado: ${email}`);
  } catch (error) {
    // Sin superadmin inicial el servicio igual funciona: no se detiene el arranque
    console.error("No se pudo crear el superadmin inicial:", error.message);
  }
}
