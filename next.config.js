/** @type {import('next').NextConfig} */

const nextConfig = {
  // Avoid file system watcher errors
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
  // Disable React StrictMode temporarily
  reactStrictMode: true,
  // Disable symlinks which are causing issues with OneDrive
  experimental: {
    // Prevents next.js from using symlinks that cause issues in OneDrive
    disableSymlinksInBuild: true,
    // Disable filesystem cache for development
    disableOptimizedLoading: true,
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
  // Use polling for file changes
  webpack: (config, { isServer, dev }) => {
    if (dev && !isServer) {
      // Use polling instead of filesystem events
      config.watchOptions = {
        poll: 1000, // Check for changes every second
        aggregateTimeout: 300, // Delay before rebuilding
        ignored: /node_modules/,
      };
    }
    return config;
  },
  // Increase timeout for large operations
  staticPageGenerationTimeout: 120,
};

module.exports = nextConfig; 