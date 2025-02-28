module.exports = ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  meta_token: env('META_TOKEN', ''),
  url: env('PUBLIC_URL', 'https://api.arnoproducciones.com'),  // URL pública del backend
  admin: {
    url: env('ADMIN_URL', 'https://admin.arnoproducciones.com'),  // Corrige la URL del panel de administración
  },
  app: {
    keys: env.array('APP_KEYS'),
  },
});
