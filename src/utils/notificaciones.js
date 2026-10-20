// Al cerrar sesión, NotificacionesBiblioTK corta los sockets abiertos con esa cookie: así una
// pestaña que quedó abierta deja de recibir avisos. Solo viaja el hash, nunca el valor de la cookie.
// No se espera la respuesta: si el servicio no está, solo queda en la consola
const urlNotificaciones =
  process.env.NOTIFICACIONES_URL?.trim() || "http://localhost:3006/NotificacionesBiblioTK";

export function avisarCierreDeSesion(tokenHash) {
  const clave = process.env.NOTIFICACIONES_CLAVE?.trim();

  fetch(`${urlNotificaciones}/interno/sesiones/cierre`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(clave && { "x-clave-interna": clave }),
    },
    body: JSON.stringify({ tokenHash }),
    signal: AbortSignal.timeout(3000),
  }).catch((error) => {
    console.warn(`No se pudo avisar el cierre de sesión a NotificacionesBiblioTK: ${error.message}`);
  });
}
