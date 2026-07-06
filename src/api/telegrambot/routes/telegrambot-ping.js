"use strict";

module.exports = {
  routes: [
    {
      method: "GET",
      path: "/telegrambot/ping-city",
      handler: "telegrambot-ping.pingCity",
      config: {
        auth: false, // SOLO prueba local. Luego lo aseguramos.
      },
    },
  ],
};
