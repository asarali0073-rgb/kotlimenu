// The Next.js server also acts as the API gateway (replaces Nginx): /api/* is forwarded to the microservices.
const AUTH = process.env.AUTH_SERVICE_URL || 'http://localhost:4001';
const RESTAURANT = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:4002';
const MENU = process.env.MENU_SERVICE_URL || 'http://localhost:4003';
const NOTIFY = process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:4004';

module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: false, // required so Server-Sent Events are not buffered
  experimental: { proxyTimeout: 3600000 },
  async headers() {
    return [{source:'/hero/:asset*',headers:[{key:'Cache-Control',value:'public, max-age=86400'}]}];
  },
  async rewrites() {
    return [
      { source: '/api/health/auth', destination: `${AUTH}/health` },
      { source: '/api/health/restaurants', destination: `${RESTAURANT}/health` },
      { source: '/api/health/menus', destination: `${MENU}/health` },
      { source: '/api/health/notifications', destination: `${NOTIFY}/health` },
      { source: '/api/auth/:path*', destination: `${AUTH}/api/auth/:path*` },
      { source: '/api/public/menus/:path*', destination: `${MENU}/api/public/menus/:path*` },
      { source: '/api/public/restaurants/:path*', destination: `${RESTAURANT}/api/public/restaurants/:path*` },
      { source: '/api/public/restaurants', destination: `${RESTAURANT}/api/public/restaurants` },
      { source: '/api/display/:id/events', destination: `${NOTIFY}/api/display/:id/events` },
      { source: '/api/notifications/:path*', destination: `${NOTIFY}/api/notifications/:path*` },
      { source: '/api/restaurants/:id/menu/:path*', destination: `${MENU}/api/restaurants/:id/menu/:path*` },
      { source: '/api/menus/:path*', destination: `${MENU}/api/menus/:path*` },
      { source: '/api/display/:path*', destination: `${MENU}/api/display/:path*` },
      { source: '/api/media/:path*', destination: `${MENU}/api/media/:path*` },
      { source: '/api/restaurants', destination: `${RESTAURANT}/api/restaurants` },
      { source: '/api/restaurants/:path*', destination: `${RESTAURANT}/api/restaurants/:path*` },
    ];
  },
};
