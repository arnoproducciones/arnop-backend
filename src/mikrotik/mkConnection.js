"use strict";

const { RouterOSAPI } = require("node-routeros");

/**
 * Conexión segura a MikroTik
 * - Maneja evento 'error' (evita crash)
 * - Hace connect internamente
 * - Devuelve conexión lista para usar
 */
module.exports.APIARNOP = async function (mikrotikHost) {
  const [ip, port] = mikrotikHost.split(":");

  const mk = new RouterOSAPI({
    host: ip,
    user: "API_ARNOP",
    password: process.env.MIKROTIK_API_SECRET,
    port: port ? parseInt(port) : 8728,
    timeout: 10000,
    keepalive: true,
  });

  // ⭐ CRÍTICO: evitar que node-routeros tumbe el proceso
  mk.on("error", (err) => {
    console.error(
      `[MK ERROR] ${ip}:${port || 8728} -> ${err?.errno || ""} ${
        err?.message || err
      }`
    );
  });

  try {
    await mk.connect();
    return mk;
  } catch (err) {
    console.error(
      `[MK CONNECT FAIL] ${ip}:${port || 8728} -> ${err?.message}`
    );
    try {
      mk.close?.();
      mk.disconnect?.();
    } catch (_) {}
    throw err;
  }
};