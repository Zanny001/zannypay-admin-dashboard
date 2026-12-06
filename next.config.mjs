/** @type {import('next').NextConfig} */

function allowedOrigins(value = '') {
  return value.split(',').map((entry) => entry.trim()).filter(Boolean).flatMap((entry) => {
    try {
      const url = new URL(entry);
      const isHttpsOrigin = url.protocol === 'https:' && url.origin === entry;
      const isLocalDevelopmentOrigin = process.env.NODE_ENV !== 'production'
        && url.protocol === 'http:'
        && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
        && url.origin === entry;
      return isHttpsOrigin || isLocalDevelopmentOrigin ? [url.origin] : [];
    } catch {
      return [];
    }
  });
}

const mediaOrigins = allowedOrigins(process.env.EXPERIENCES_MEDIA_ORIGINS).join(' ');
const uploadOrigins = allowedOrigins(process.env.EXPERIENCES_UPLOAD_ORIGINS).join(' ');

// Security headers applied to every response. Remote campaign media and
// direct-to-object-storage uploads are limited to explicitly configured
// origins; the browser still talks to the backend through same-origin BFF routes.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  ...(process.env.NODE_ENV === 'production'
    ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' }]
    : []),
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: ${mediaOrigins}`,
      "font-src 'self' data:",
      `media-src 'self' blob: ${mediaOrigins}`,
      `connect-src 'self' ${uploadOrigins}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join('; '),
  },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  webpack(config, { dev }) {
    if (dev) {
      config.watchOptions = { poll: 1000, aggregateTimeout: 300 };
    }
    return config;
  },
};

export default nextConfig;
