'use strict';

module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/whatsapps/send',
      handler: 'whatsapp.sendMessage',
      config: {
        auth: false,
        policies: [],
        middlewares: []
      }
    },
    {
      method: 'GET',
      path: '/whatsapps',
      handler: 'whatsapp.find',
      config: { policies: [], middlewares: [] }
    },
    {
      method: 'GET',
      path: '/whatsapps/:id',
      handler: 'whatsapp.findOne',
      config: { policies: [], middlewares: [] }
    },
    {
      method: 'POST',
      path: '/whatsapps',
      handler: 'whatsapp.create',
      config: { policies: [], middlewares: [] }
    },
    {
      method: 'PUT',
      path: '/whatsapps/:id',
      handler: 'whatsapp.update',
      config: { policies: [], middlewares: [] }
    },
    {
      method: 'DELETE',
      path: '/whatsapps/:id',
      handler: 'whatsapp.delete',
      config: { policies: [], middlewares: [] }
    }
  ]
};
