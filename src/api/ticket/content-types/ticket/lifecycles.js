"use strict";

module.exports = {
  async afterCreate(event) {
    try {
      const { result } = event;

      // 1) Cargar el telegrambot de SOPORTE (id=8)
      const telegrambot = await strapi.db
        .query("api::telegrambot.telegrambot")
        .findOne({ where: { id: 8 } });

      if (!telegrambot?.token || !telegrambot?.chat) {
        strapi.log.warn("[TG][ticket afterCreate] telegrambot id=8 no configurado");
        return;
      }

      // 2) Re-consultar ticket con populate (para tener client, tickettype, etc.)
      const ticket = await strapi.db.query("api::ticket.ticket").findOne({
        where: { id: result.id },
        populate: {
          client: { populate: { neighborhood: true } },
          tickettype: true,
          assiganted: true,
          city: true,
        },
      });

      if (!ticket) {
        strapi.log.warn("[TG][ticket afterCreate] ticket no encontrado tras crear");
        return;
      }

      // 3) Neighborhood “seguro” (tu función pide un string aparte)
      const neighborhood =
        ticket.client?.neighborhood?.name ||
        ticket.client?.neighborhood?.Name ||
        ticket.client?.neighborhood ||
        "N/A";

      // 4) Enviar a Telegram (Soporte)
      const tg = require("../../../../mikrotik/telegram");
      await tg.simpleTelegramCreateTicket(ticket, neighborhood, telegrambot);

      strapi.log.info(`[TG][ticket afterCreate] enviado ticket ${ticket.id} a soporte`);
    } catch (err) {
      strapi.log.error("[TG][ticket afterCreate] ERROR:", err);
    }
  },
};
