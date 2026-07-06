'use strict'

module.exports = {
  async search (ctx) {
    try {
      const { codes, city, status } = ctx.request.body

      const filters = {
        name: 'TELEVISION',
        tvspec: { technologytv: { name: 'FTTH' } }
      }

      if (city) filters.city = { name: city }
      if (codes && codes.length > 0) filters.code = { $in: codes }
      if (status === 'active') { filters.active = true; filters.indebt = false }
      else if (status === 'indebt') { filters.active = true; filters.indebt = true }
      else if (status === 'retired') { filters.active = false }

      const results = await strapi.entityService.findMany('api::service.service', {
        filters,
        populate: {
          city: { fields: ['name'] },
          tvspec: { populate: { technologytv: { fields: ['name'] } } },
          normalized_client: { fields: ['id'] }
        },
        fields: ['id', 'code', 'client_name', 'active', 'indebt', 'address', 'phone'],
        pagination: { pageSize: codes ? codes.length * 2 + 50 : 500 },
        sort: { code: 'asc' }
      })

      return ctx.send({ data: results, total: results.length })
    } catch (err) {
      strapi.log.error('[ftth/search]', err)
      return ctx.internalServerError('Error en búsqueda FTTH')
    }
  }
}
