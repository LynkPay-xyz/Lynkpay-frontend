import type { NextConfig } from 'next';

const backend = new URL(process.env.LYNKPAY_BACKEND_URL ?? 'http://127.0.0.1:8080').origin;
const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${backend}/api/v1/:path*` }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Content-Security-Policy', value: "base-uri 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'" },
      ],
    }, ...['claim', 'payment'].map((route) => ({
      source: `/${route}/:path*`,
      headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
    }))];
  },
};
export default config;
