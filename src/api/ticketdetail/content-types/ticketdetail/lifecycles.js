"use strict";

module.exports = {
  async afterCreate(event) {
    const { result } = event;

    // NO bloquear el request por Telegram
    setImmediate(async () => {
      try {
        // 1) cargar config telegram
        const telegrambot = await strapi.db
          .query("api::telegrambot.telegrambot")
          .findOne({ where: { id: 8 } });

        if (!telegrambot?.token || !telegrambot?.chat) {
          strapi.log.warn("[TG][ticket afterCreate] telegrambot id=8 no configurado");
          return;
        }

        // 2) Re-consultar el ticket con relaciones pobladas (clave)
        const ticket = await strapi.db.query("api::ticket.ticket").findOne({
          where: { id: result.id },
          populate: {
            client: true,
            service: { populate: { city: true, plan: true } }, // ajusta si aplica
            tickettype: true, // ajusta si aplica
          },
        });

        if (!ticket) {
          strapi.log.warn("[TG][ticket afterCreate] Ticket no encontrado para notificar");
          return;
        }

        // 3) Null-safety total
        const clientCode = ticket?.client?.code ?? ticket?.service?.code ?? "N/A";
        const clientName = ticket?.client?.name ?? "N/A";
        const cityName = ticket?.service?.city?.name ?? "N/A";
        const planName = ticket?.service?.plan?.name ?? "N/A";
        const ticketType = ticket?.tickettype?.name ?? "N/A";

        // 4) Armar mensaje (ejemplo)
        const msg =
          `🎫 Nuevo ticket\n` +
          `Código: ${clientCode}\n` +
          `Cliente: ${clientName}\n` +
          `Ciudad: ${cityName}\n` +
          `Plan: ${planName}\n` +
          `Tipo: ${ticketType}`;

        // 5) Enviar Telegram (tu función real aquí)
        // await sendTelegramMessage(telegrambot.token, telegrambot.chat, msg);

      } catch (err) {
        // JAMÁS romper el flujo
        strapi.log.error("[TG][ticket afterCreate] ERROR:", err);
      }
    });
  },
};