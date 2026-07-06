module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/clientstatus',
      handler: 'clientstatus.getClientStatus',
    },
    {
      method: 'GET',
      path: '/clientstatus/basic',
      handler: 'clientstatus.infoClienteBasico',
      config: {
        policies: [],
        auth: false
      }
    }
  ]
};
