'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const fetch = require('node-fetch');

module.exports = createCoreController('api::whatsapp.whatsapp', ({ strapi }) => ({

  async sendMessage(ctx) {
    try {
      const { phone, template } = ctx.request.body;

      if (!phone || !template) {
        return ctx.badRequest('Faltan parámetros: phone y template son requeridos');
      }

      const response = await fetch(
        `https://graph.facebook.com/v19.0/${phone}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.META_TOKEN}`
          },
          body: JSON.stringify(template)
        }
      );

      const data = await response.json();

      if (!response.ok) {
        strapi.log.error('Meta API error: ' + JSON.stringify(data));
        return ctx.badRequest('Error de Meta API', { details: data });
      }

      return ctx.send(data);
    } catch (error) {
      strapi.log.error('sendMessage error: ' + error.message);
      return ctx.internalServerError('Error interno al enviar mensaje');
    }
  }

}));
