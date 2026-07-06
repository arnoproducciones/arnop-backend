'use strict';

module.exports = {
  async reporticket(ctx) {
    const { city, tickettypes, clienttype, dateFrom, dateTo } = ctx.query;

    if (!city || !dateFrom || !dateTo) {
      return ctx.badRequest('city, dateFrom y dateTo son requeridos');
    }

    let tickettypeIds = [];
    if (tickettypes) {
      tickettypeIds = String(tickettypes).split(',').map(id => parseInt(id)).filter(Boolean);
    }

    const db = strapi.db.connection;

    let query = db('tickets as t')
      .select(
        't.id',
        't.created_at as fecha',
        // cliente directo (tickets viejos)
        db.raw('COALESCE(cl.name, s.client_name) as nombre'),
        db.raw('COALESCE(cl.dni, nc.dni) as cedula'),
        db.raw('COALESCE(cl.address, s.address) as direccion'),
        's.neighborhood as barrio',
        'tt.name as tipo_ticket',
        'ct.name as clienttype',
        'c.name as ciudad'
      )
      .leftJoin('tickets_city_links as tcl', 't.id', 'tcl.ticket_id')
      .leftJoin('cities as c', 'tcl.city_id', 'c.id')
      // cliente directo
      .leftJoin('tickets_client_links as tclk', 't.id', 'tclk.ticket_id')
      .leftJoin('clients as cl', 'tclk.client_id', 'cl.id')
      // servicio
      .leftJoin('tickets_service_links as tsl', 't.id', 'tsl.ticket_id')
      .leftJoin('services as s', 'tsl.service_id', 's.id')
      // cliente normalizado desde servicio
      .leftJoin('services_normalized_client_links as sncl', 's.id', 'sncl.service_id')
      .leftJoin('normalized_clients as nc', 'sncl.normalized_client_id', 'nc.id')
      // clienttype
      .leftJoin('tickets_clienttype_links as tctlk', 't.id', 'tctlk.ticket_id')
      .leftJoin('clienttypes as ct', 'tctlk.clienttype_id', 'ct.id')
      // tipo ticket
      .leftJoin('tickets_tickettype_links as tttlk', 't.id', 'tttlk.ticket_id')
      .leftJoin('tickettypes as tt', 'tttlk.tickettype_id', 'tt.id')
      .whereRaw('UPPER(c.name) = ?', [city.trim().toUpperCase()])
      .where('t.created_at', '>=', dateFrom + ' 00:00:00')
      .where('t.created_at', '<=', dateTo + ' 23:59:59')
      .orderBy('t.created_at', 'asc');

    if (tickettypeIds.length > 0) {
      query = query.whereIn('tt.id', tickettypeIds);
    }

    if (clienttype) {
      query = query.whereRaw('UPPER(ct.name) = ?', [clienttype.trim().toUpperCase()]);
    }

    const results = await query;

    const summary = {};
    for (const row of results) {
      const key = row.tipo_ticket || 'SIN TIPO';
      summary[key] = (summary[key] || 0) + 1;
    }

    return ctx.send({
      total: results.length,
      summary,
      data: results
    });
  }
};
