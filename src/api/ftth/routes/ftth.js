module.exports = {
  routes: [
    {
      method: 'POST',
      path: '/ftth/search',
      handler: 'ftth.search',
      config: {
        policies: [],
        middlewares: []
      }
    }
  ]
}
