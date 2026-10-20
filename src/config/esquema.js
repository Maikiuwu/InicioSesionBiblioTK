import pool from "./db.js";

// La cookie token_acceso solo lleva un valor aleatorio: a quién pertenece (y con qué rol) se busca aquí.
// Se guarda el hash SHA-256 del valor, no el valor: una copia de la tabla no sirve como cookie.
// Cerrar sesión borra la fila, y borrar un usuario borra sus sesiones (ON DELETE CASCADE)
const crearTablaSesiones = `
  CREATE TABLE IF NOT EXISTS sesiones (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id INT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    creada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expira DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sesiones_token (token_hash),
    KEY idx_sesiones_usuario (usuario_id),
    KEY idx_sesiones_expira (expira),
    CONSTRAINT fk_sesiones_usuarios FOREIGN KEY (usuario_id)
      REFERENCES usuarios (id) ON DELETE CASCADE ON UPDATE CASCADE
  ) ENGINE=InnoDB`;

export async function asegurarTablaSesiones() {
  try {
    await pool.query(crearTablaSesiones);
  } catch (error) {
    console.error("No se pudo preparar la tabla sesiones:", error.message);
    throw error;
  }
}
