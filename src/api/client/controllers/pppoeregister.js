'use strict';

module.exports = {
  async createEntry(ctx) {

    try {

      const { client, type, city } = ctx.request.query;

      if (!client || !type || !city) {
        return ctx.badRequest('Faltan parámetros');
      }

      // ================================
      // 1️⃣ BUSCAR SERVICE CORRECTO
      // ================================
      const services = await strapi.entityService.findMany('api::service.service', {
        filters: {
          code: client,
          name: 'INTERNET',
          city: {
            name: city
          }
        },
        populate: ['city'],
        sort: { id: 'desc' },
        limit: 1
      });

      if (!services.length) {
        return ctx.send({ success: false, message: 'Servicio no encontrado' });
      }

      const service = services[0];

      // ================================
      // 2️⃣ BUSCAR CLIENTE POR DNI
      // ================================
      let clientFound = await strapi.entityService.findMany('api::client.client', {
        filters: {
          dni: service.dni,
          city: {
            name: city
          }
        },
        limit: 1
      });

      // ================================
      // 3️⃣ SI NO EXISTE → CREAR CLIENTE
      // ================================
      if (!clientFound.length) {

        const newClient = await strapi.entityService.create('api::client.client', {
          data: {
            name: service.client_name,
            dni: service.dni,
            phone: service.phone,
            publishedAt: new Date(),
            city: service.city.id
          }
        });

        clientFound = newClient;

      } else {
        clientFound = clientFound[0];
      }

      // ================================
      // 4️⃣ CREAR EVENTO PUBLICADO
      // ================================
      const event = await strapi.entityService.create('api::pppoe-event.pppoe-event', {
        data: {
          type,
          service: service.id,
          client: clientFound.id,
          publishedAt: new Date() // 🔥 Esto evita que quede Draft
        }
      });

      return ctx.send({
        success: true,
        event_id: event.id,
        service_id: service.id,
        client_id: clientFound.id
      });

    } catch (error) {
      console.error(error);
      return ctx.internalServerError('Error creando evento');
    }
  }
};
