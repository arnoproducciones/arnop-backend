'use strict';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/reporticket',
      handler: 'reporticket.reporticket',
      config: { policies: [] }
    }
  ]
};
