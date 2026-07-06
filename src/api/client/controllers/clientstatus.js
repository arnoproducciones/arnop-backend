'use strict';

/**
 * A set of functions called "actions" for `clientstatus`
 */
const { mkClientStatus, mkWisproContractStatus } = require('../../../mikrotik/functions');

module.exports = {
  async getClientStatus(ctx) {
    const searchService = await strapi.entityService.findOne(
      "api::service.service",
      ctx.query.id,
      {
        populate: {
          city: true,
          normalized_client: true
        }
      }
    );

    const cityName = searchService?.city?.name || null;
    const isMariquita = String(cityName || '').trim().toUpperCase() === 'MARIQUITA';

    const searchCity = await strapi
      .service("api::city.city")
      .findOne(searchService.city.id, { populate: "mikrotiks" });

    const mikrotiks = searchCity.mikrotiks || [];
    const ipList = mikrotiks.map((m) => m.ip).filter(Boolean);

    const response = await Promise.all(
      ipList.map(async (ip) => {
        const r = await mkClientStatus(
          ip,
          searchService.code,
          searchService.normalized_client.dni,
          searchService.newModel
        );
        return { ...r, __hostIp: ip }; // para saber de qué router vino
      })
    );

    // Enriquecimiento mora SOLO para Mariquita
    const applyMariquitaMora = async (picked) => {
      if (!isMariquita) return picked;

      const clientIp = picked?.address || null;

      const wispro = await mkWisproContractStatus(picked.__hostIp, clientIp);

      return {
        ...picked,
        wispro,
        mora: wispro?.status === "CORTADO",
      };
    };

    if (response && Array.isArray(response) && response.length > 0) {
      const mkResponse = response.filter((mikrotik) => mikrotik.exists === true);
      const onlineRes = mkResponse.filter((mikrotik) => mikrotik.online === true);

      if (onlineRes.length > 0) {
        let picked = await applyMariquitaMora(onlineRes[0]);
        delete picked.__hostIp;
        return ctx.send({ data: picked, error: null });
      } else {
        if (ipList.length > 1) {
          const goodReponse = mkResponse.filter(
            (client) => client.offlineTime !== '1970-01-01 00:00:00'
          );

          if (goodReponse.length > 0) {
            let mostRecentDate = new Date(
              Math.max.apply(
                null,
                goodReponse.map((e) => new Date(e.offlineTime))
              )
            );

            let mostRecentClient = goodReponse.find(
              (e) => new Date(e.offlineTime).getTime() === mostRecentDate.getTime()
            );

            let picked = await applyMariquitaMora(mostRecentClient);
            delete picked.__hostIp;
            return ctx.send({ data: picked, error: null });
          }

          // fallback: si no hay offlineTime válido, devuelve el primero que exista
          if (mkResponse.length > 0) {
            let picked = await applyMariquitaMora(mkResponse[0]);
            delete picked.__hostIp;
            return ctx.send({ data: picked, error: null });
          }

          return ctx.send({ data: null, error: 500 });
        } else {
          let picked = await applyMariquitaMora(response[0]);
          delete picked.__hostIp;

          return ctx.send({
            data: picked,
            error: response[0].exists ? null : 500,
          });
        }
      }
    } else {
      return ctx.send({ data: null, error: 500 });
    }
  },

  async infoClienteBasico(ctx) {
    const { codigo } = ctx.query;

    if (!codigo) {
      return ctx.badRequest('Código es requerido');
    }

    const cliente = await strapi.entityService.findMany('api::client.client', {
      filters: {
        code: codigo,
        city: { name: 'Mariquita' },
        clienttype: { name: 'internet' }
      },
      populate: ['addresses', 'addresses.neighborhood', 'city']
    });

    if (!cliente || cliente.length === 0) {
      return ctx.notFound('Cliente no encontrado o no tiene internet en Mariquita');
    }

    const c = cliente[0];
    return {
      codigo: c.code,
      nombre: c.name,
      direccion: c.addresses?.[0]?.name || 'SIN DIRECCIÓN',
      ciudad: c.city?.name,
      internet: true
    };
  }
};