function sanitizeString(str) {
  if (!str) return "";
  const res1 = String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const res2 = res1.replace(/[^a-z0-9áéíóúñü \.\n@ñ,_-]/gim, "");
  return res2;
}

// 🔒 Switch global para activar/desactivar Telegram
const TG_ENABLED =
  String(process.env.TG_ENABLED ?? "true").toLowerCase() === "true";

// Helpers seguros
const safe = (v, fb = "N/A") =>
  v === null || v === undefined || v === "" ? fb : v;

const safeName = (obj, fb = "N/A") => safe(obj?.name, fb);
const safeUser = (obj, fb = "N/A") => safe(obj?.username, fb);
const safeVal = (v, fb = "N/A") => safe(v, fb);

async function send(bot, chatid, message) {
  if (!TG_ENABLED) return true;
  if (!bot || !chatid) return true;

  const fetch = require("node-fetch");

  try {
    const req =
      "https://api.telegram.org/bot" +
      bot +
      "/sendMessage?chat_id=" +
      chatid +
      "&text=" +
      encodeURIComponent(sanitizeString(message));

    await fetch(req);
  } catch (err) {
    console.log("Telegram error:", err.message);
  }
}

/* =========================
   CREAR CLIENTE
========================= */
module.exports.simpleTelegramCreate = async function (input, telegrambot) {
  if (!TG_ENABLED) return true;

  const message = `CREADO
${safeVal(input?.code)}
${safeVal(input?.name)}
${safeVal(input?.dni)}
${safeVal(input?.address)}
${safeName(input?.neighborhood)}
${safeVal(input?.phone)}
${safeName(input?.city)}
${safeName(input?.plan)}
${safeVal(input?.wifi_ssid)}
${safeVal(input?.wifi_password)}
${safeUser(input?.operator)}
${safeVal(input?.createdAt)}`;

  await send(telegrambot?.token, telegrambot?.log, message);
};

/* =========================
   SOLICITUD ACTIVACIÓN
========================= */
module.exports.simpleTelegramCreateRequest = async function (
  input,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  const message = `SOLICITUD DE ACTIVACION
${safeVal(input?.client?.code)}
${safeVal(input?.client?.name)}
${safeVal(input?.client?.dni)}
${safeVal(input?.client?.address)}
${safeName(input?.client?.neighborhood)}
${safeVal(input?.client?.phone)}
${safeName(input?.city)}
${safeVal(input?.client?.wifi_ssid)}
${safeVal(input?.client?.wifi_password)}
${safeVal(input?.client?.mac_address)}
NAP-ONU: ${safeVal(input?.client?.nap_onu_address)}
POTENCIA: ${safeVal(input?.client?.opticalPower)}
${safeUser(input?.operator)}
${safeVal(input?.createdAt)}`;

  await send(telegrambot?.token, telegrambot?.binnacle, message);
};

/* =========================
   APROBADO (ADMINCREATE)
========================= */
module.exports.simpleTelegramAdminCreate = async function (
  client,
  telegrambot,
  operator
) {
  if (!TG_ENABLED) return true;

  const message = `APROBADO
${safeVal(client?.code)}
${safeVal(client?.name)}
${safeVal(client?.dni)}
${safeVal(client?.address)}
${safeName(client?.neighborhood)}
${safeVal(client?.phone)}
${safeName(client?.city)}
${safeName(client?.plan)}
${safeVal(client?.wifi_ssid)}
${safeVal(client?.wifi_password)}
${safeVal(client?.mac_address)}
NAP-ONU: ${safeVal(client?.nap_onu_address)}
POTENCIA: ${safeVal(client?.opticalPower)}
${safeVal(operator)}
${safeVal(client?.createdAt)}`;

  await send(telegrambot?.token, telegrambot?.binnacle, message);
};

/* =========================
   ACTUALIZAR CLIENTE
========================= */
module.exports.simpleTelegramUpdate = async function (input, telegrambot) {
  if (!TG_ENABLED) return true;

  const message = `ACTUALIZADO
${safeVal(input?.code)}
${safeVal(input?.name)}
${safeVal(input?.dni)}
${safeVal(input?.address)}
${safeName(input?.neighborhood)}
${safeVal(input?.phone)}
${safeName(input?.city)}
${safeName(input?.plan)}
${safeVal(input?.wifi_ssid)}
${safeVal(input?.wifi_password)}
${safeName(input?.technology)}
NAP-ONU: ${safeVal(input?.nap_onu_address)}
POTENCIA: ${safeVal(input?.opticalPower)}dBm
${safeUser(input?.operator)}
${safeVal(input?.createdAt)}`;

  await send(telegrambot?.token, telegrambot?.log, message);
};

/* =========================
   CAMBIO PLAN / RECONEXIÓN
========================= */
module.exports.simpleTelegramUpdatePlan = async function (
  input,
  operator,
  isRx,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  const title = isRx ? "RECONEXIÓN" : "CAMBIO DE PLAN";

  const message = `${title}
${safeVal(input?.code)}
${safeVal(input?.name)}
${safeName(input?.plan)}
${safeVal(operator)}`;

  await send(telegrambot?.token, telegrambot?.binnacle, message);
};

/* =========================
   BORRAR
========================= */
module.exports.simpleTelegramDelete = async function (input, telegrambot) {
  if (!TG_ENABLED) return true;

  const message = `BORRADO
${safeVal(input?.code)}
${safeVal(input?.name)}
${safeUser(input?.operator)}`;

  await send(telegrambot?.token, telegrambot?.log, message);
};

/* =========================
   CAMBIO CLAVE
========================= */
module.exports.simpleTelegramPasswordChange = async function (
  input,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  const message = `CAMBIO DE CLAVE
${safeVal(input?.code)}
${safeVal(input?.name)}`;

  await send(telegrambot?.token, telegrambot?.chat, message);
};

/* =========================
   NUEVO TICKET
========================= */
module.exports.simpleTelegramCreateTicket = async function (
  input,
  neighborhood,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  const message = `ℹ NUEVO TICKET ℹ️
${safeVal(input?.client?.code)}
${safeVal(input?.client?.name)}
${safeVal(input?.client?.address)}
${safeVal(neighborhood)}
${safeVal(input?.client?.phone)}
${safeName(input?.tickettype)}

${safeVal(input?.details)}
Informa: ${safeUser(input?.assiganted)}`;

  await send(telegrambot?.token, telegrambot?.chat, message);
};

/* =========================
   AVANCE / CIERRE TICKET
========================= */
module.exports.simpleTelegramCreateTicketAdvance = async function (
  input,
  client,
  tickettype,
  assiganted,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  const title = input?.ticket?.active
    ? "AVANCE DE TICKET"
    : "✅ CIERRE DE TICKET ✅";

  const state = input?.ticket?.active ? "CASO ACTIVO" : "CASO CERRADO";

  const message = `${title}
${safeVal(client?.name)}
${safeName(tickettype)}
${safeVal(input?.details)}

${state}
${safeVal(assiganted)}`;

  await send(telegrambot?.token, telegrambot?.chat, message);
};

/* =========================
   LISTA TICKETS ACTIVOS
========================= */
module.exports.simpleTelegramSendActiveTicketList = async function (
  ticketlist,
  telegrambot
) {
  if (!TG_ENABLED) return true;

  let message = "✴️ TICKETS ACTIVOS RESTANTES ✴️\n\n";

  ticketlist?.forEach((ticket) => {
    if (ticket?.active) {
      message += `➡️ ${safeVal(ticket?.client?.code)} - ${safeVal(
        ticket?.client?.name
      )} - ${safeName(ticket?.tickettype)}\n\n`;
    }
  });

  await send(telegrambot?.token, telegrambot?.chat, message);
};