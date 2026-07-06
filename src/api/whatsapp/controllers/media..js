'use strict';
const fetch = require('node-fetch');

module.exports = {
  async getMedia(ctx) {
    const mediaid = ctx.request.query.mediaid

    try {
      // 1) Obtener metadata del media
      const metaRes = await fetch(`https://graph.facebook.com/v14.0/${mediaid}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${process.env.META_TOKEN}` }
      })
      const data = await metaRes.json()

      if (data.error) {
        ctx.status = 403
        return { status: 403, error: data.error }
      }

      // 2) Descargar el binario
      const mediaRes = await fetch(data.url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${process.env.META_TOKEN}` }
      })

      // 3) Obtener content-type real de Meta
      const contentType = mediaRes.headers.get('content-type') || 'application/octet-stream'
      const binary = Buffer.from(await mediaRes.arrayBuffer())

      // 4) Devolver con headers correctos
      ctx.set('Content-Type', contentType)
      ctx.set('Content-Length', binary.length)
      ctx.set('Access-Control-Allow-Origin', '*')
      ctx.set('Cache-Control', 'public, max-age=86400')
      ctx.body = binary

    } catch (err) {
      strapi.log.error('[getMedia] ERROR:', err)
      ctx.status = 500
      return { error: err.message }
    }
  }
}
