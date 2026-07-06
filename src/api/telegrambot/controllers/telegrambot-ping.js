"use strict";

module.exports = {
  async pingCity(ctx) {
    const city = String(ctx.query.city || "").toUpperCase().trim();

    if (!city) {
      ctx.body = { ok: false, error: "Falta ?city=FRESNO o ?city=MARIQUITA" };
      return;
    }

    const cityRow = await strapi.db.query("api::city.city").findOne({
      where: { name: city },
      populate: { telegrambots: true },
    });

    if (!cityRow) {
      ctx.body = { ok: false, error: `Ciudad no encontrada: ${city}` };
      return;
    }

    if (!cityRow.telegrambots || cityRow.telegrambots.length === 0) {
      ctx.body = { ok: false, error: `La ciudad ${city} no tiene telegrambots asociados` };
      return;
    }

    // Tomamos el primer telegrambot asociado (order 1)
    const telegrambot = cityRow.telegrambots[0];

    const tg = require("../../../mikrotik/telegram");
    const input = { code: "99999", name: `PING ${city}`, plan: { name: "TEST" } };

    await tg.simpleTelegramUpdatePlan(input, "server", false, telegrambot);

    ctx.body = {
      ok: true,
      city,
      telegrambot_id: telegrambot.id,
      chat: telegrambot.binnacle,
    };
  },
};
