/** @type {import('next').NextConfig} */
const nextConfig = {
  // Allow accessing the dev server from other local origins (e.g. LAN IP).
  // See: https://nextjs.org/docs/app/api-reference/config/next-config-js/allowedDevOrigins
  //
  // If your LAN IP changes, add the new host here.
  allowedDevOrigins: ['localhost'],

  images: {
    unoptimized: true,
  },
  reactStrictMode: true,
  staticPageGenerationTimeout: 120,
  
  // Increase body size limit for file uploads
  experimental: {
    serverActions: {
      bodySizeLimit: '20mb',
    },
  },
  
  // Add rewrites to proxy /api requests to the backend during development
  async rewrites() {
    return [
      {
        source: '/api/:path*', // Match any path starting with /api/
        destination: `${process.env.BACKEND_URL || `http://${process.env.BACKEND_HOST || 'localhost'}:${process.env.BACKEND_PORT || '3001'}`}/api/:path*`,
      },
    ]
  },

  webpack: (config, { isServer }) => {
    return config;
  },
}

export default nextConfig
