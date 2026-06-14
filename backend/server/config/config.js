/**
 * config.js
 * Application configuration
 */

const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

module.exports = {
  // Server configuration
  server: {
    port: process.env.PORT || 3001,
    env: process.env.NODE_ENV || 'development',
  },
  
  // LightRAG configuration
  lightrag: {
    apiUrl: process.env.LIGHTRAG_API_URL || 'http://localhost:8000',
  },
  
  // Optional: Database configuration
  database: {
    // If using MongoDB
    mongodb: {
      uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/flashrag',
    },
  },
}; 