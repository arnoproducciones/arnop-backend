'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/technologytvs',
      handler: 'technologytv.find',
      config: {
        auth: false,
      },
    },
    {
      method: 'GET',
      path: '/technologytvs/:id',
      handler: 'technologytv.findOne',
      config: {
        auth: false,
      },
    },
  ],
};

