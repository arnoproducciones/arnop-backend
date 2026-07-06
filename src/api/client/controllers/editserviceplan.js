'use strict';

/**
 * POST /api/editserviceplan
 * body: { data: { id, plan, kick, isRx, operator } }
 */

const { mkSetClientPlanInformation } = require('../../../mikrotik/mkSetClientPlanInformation');

module.exports = {
  async editserviceplan(ctx) {
    try {
      const payload = ctx?.request?.body?.data || {};
      const id = payload.id;
      const planId = payload.plan;
      const kick = !!payload.kick;

      if (!id || !planId) {
        return ctx.badRequest('Faltan campos requeridos: id y plan');
      }

      // 1) Buscar plan
      const searchPlan = await strapi.entityService.findOne('api::plan.plan', planId, {
        fields: ['id', 'name', 'mikrotik_name'],
      });

      if (!searchPlan) {
        return ctx.notFound('Plan no encontrado');
      }

      // En caso de que mikrotik_name no exista, usar name como fallback
      const newClientPlan = searchPlan.mikrotik_name || searchPlan.name;

      // 2) Buscar servicio con populate necesario
      const clientObj = await strapi.entityService.findOne('api::service.service', id, {
        populate: {
          city: { populate: { mikrotiks: true } },
          normalized_client: true,
        },
      });

      if (!clientObj) {
        return ctx.notFound('Servicio no encontrado');
      }

      const mikrotiks = clientObj?.city?.mikrotiks || [];
      if (!Array.isArray(mikrotiks) || mikrotiks.length === 0) {
        return ctx.badRequest('La ciudad no tiene mikrotiks asociados');
      }

      const dni = clientObj?.normalized_client?.dni || null;
      const code = clientObj?.code || null;
      const model = clientObj?.newModel ?? null;
      const removeActive = kick;

      if (!code) {
        return ctx.badRequest('El servicio no tiene code definido');
      }

      // 3) Ejecutar en todos los mikrotiks asociados a la ciudad
      const results = [];
      for (const mk of mikrotiks) {
        const mikrotikHost = mk?.ip;
        if (!mikrotikHost) {
          results.push({ ip: null, ok: false, error: 'Mikrotik sin IP' });
          continue;
        }

        try {
          const res = await mkSetClientPlanInformation(mikrotikHost, {
            newClientPlan,
            dni,
            code,
            model,
            removeActive,
          });

          results.push({ ip: mikrotikHost, ok: !!res, result: res });
        } catch (e) {
          results.push({ ip: mikrotikHost, ok: false, error: e?.message || String(e) });
        }
      }

      const ok = results.some(r => r.ok);

      return ctx.send({
        ok,
        serviceId: id,
        code,
        plan: { id: searchPlan.id, name: searchPlan.name, mikrotik_name: searchPlan.mikrotik_name || null },
        kick: removeActive,
        results,
      });
    } catch (err) {
      strapi.log.error('[editserviceplan] ERROR:', err);
      return ctx.internalServerError(err?.message || 'Error interno');
    }
  },
};