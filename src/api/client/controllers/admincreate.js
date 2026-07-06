'use strict';

/**
 * A set of functions called "actions" for `admincreate`
 */

const { mkCreateClient } = require('../../../mikrotik/mkCreateClient');

module.exports = {
  async adminCreate(ctx) {
    try {
      const client = ctx.request?.body?.data;

      if (!client || !client.id) {
        return ctx.badRequest('client.id es requerido');
      }

      if (!client?.city?.id) {
        return ctx.badRequest('client.city.id es requerido');
      }

      const id = client.id;

      // ✅ 1) Siempre activamos en DB
      await strapi.service('api::client.client').update(id, { data: { active: true } });

      // ✅ 2) Consultar ciudad desde DB (no depender del payload)
      const cityEntity = await strapi.service('api::city.city').findOne(client.city.id, {
        fields: ['name'],
        populate: { mikrotiks: { fields: ['ip'] } },
      });

      const cityName = (cityEntity?.name || '').toString().trim().toUpperCase();

      // 🚫 3) MARIQUITA: NO ejecutar MikroTik (solo DB)
      if (cityName === 'MARIQUITA') {
        return ctx.send({
          ok: true,
          activeUpdated: true,
          skipped: true,
          reason: 'MARIQUITA: se activó en DB pero se omitió la creación en MikroTik por política',
        });
      }

      // ✅ 4) Para otras ciudades: ejecutar creación en MikroTik (si hay mikrotiks asociados)
      const mikrotikHost = cityEntity?.mikrotiks?.[0]?.ip;
      if (!mikrotikHost) {
        return ctx.send({
          ok: false,
          activeUpdated: true,
          skipped: true,
          reason: 'La ciudad no tiene MikroTik asociado (solo se activó en DB)',
        });
      }

      // Importante: aquí sí esperamos la ejecución
      await mkCreateClient(mikrotikHost, client);

      return ctx.send({
        ok: true,
        activeUpdated: true,
        mikrotikCreated: true,
      });
    } catch (err) {
      strapi.log.error('[admincreate.adminCreate] Error:', err);

      // Si falla, responde con error claro
      return ctx.internalServerError('Error ejecutando adminCreate');
    }
  },
};