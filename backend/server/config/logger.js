/**
 * logger.js
 * Basic console logger
 */

const logger = {
  info: (...args) => {
    console.log('[INFO]', ...args);
  },
  warn: (...args) => {
    console.warn('[WARN]', ...args);
  },
  error: (...args) => {
    console.error('[ERROR]', ...args);
  },
  debug: (...args) => {
    // Only log debug messages if needed (e.g., based on NODE_ENV)
    if (process.env.NODE_ENV === 'development') {
      console.debug('[DEBUG]', ...args);
    }
  },
};

module.exports = logger; 