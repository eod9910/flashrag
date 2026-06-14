/**
 * Settings Service
 * Provides utilities for accessing application settings from various services
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../../.env');

/**
 * Get all environment variables from .env file
 * @returns {Object} The parsed environment variables
 */
function getEnvConfig() {
  try {
    if (fs.existsSync(envPath)) {
      return dotenv.parse(fs.readFileSync(envPath));
    }
    return {};
  } catch (error) {
    console.error('Error reading .env file:', error);
    return {};
  }
}

/**
 * Get the service provider configurations
 * @returns {Object} The service provider mappings
 */
function getServiceProviders() {
  const config = getEnvConfig();
  if (config.SERVICE_PROVIDERS) {
    try {
      return JSON.parse(config.SERVICE_PROVIDERS);
    } catch (error) {
      console.error('Error parsing SERVICE_PROVIDERS:', error);
    }
  }
  
  // Default mappings
  return {
    rag: 'gemini',
    embeddings: 'openai',
    handwriting: 'openai'
  };
}

/**
 * Parse a provider string into its components
 * @param {string} providerString - Provider string in format "provider:model[:endpoint]"
 * @returns {Object} Object with provider, model, and endpoint properties
 */
function parseProviderString(providerString) {
  if (!providerString) {
    return { provider: 'openai', model: null, endpoint: null };
  }
  
  // If it's just a provider name without any delimiters
  if (!providerString.includes(':')) {
    return { provider: providerString, model: null, endpoint: null };
  }
  
  const parts = providerString.split(':');
  return {
    provider: parts[0],
    model: parts.length > 1 ? parts[1] : null,
    endpoint: parts.length > 2 ? parts[2] : null
  };
}

/**
 * Get the API key for a specific provider
 * @param {string} provider - The provider name (openai, gemini, huggingface, etc.)
 * @returns {string|null} The API key or null if not found
 */
function getApiKey(provider) {
  const config = getEnvConfig();
  
  switch (provider.toLowerCase()) {
    case 'openai':
      return config.OPENAI_API_KEY || null;
    case 'gemini':
      return config.GEMINI_API_KEY || null;
    case 'huggingface':
      return config.HUGGINGFACE_API_KEY || null;
    default:
      return null;
  }
}

/**
 * Get the full provider configuration for a specific service
 * @param {string} service - The service name (rag, embeddings, handwriting, etc.)
 * @returns {Object} Object with provider, model, and endpoint properties
 */
function getServiceProviderConfig(service) {
  const providers = getServiceProviders();
  const providerString = providers[service] || 'openai';
  return parseProviderString(providerString);
}

/**
 * Get the API provider to use for a specific service
 * @param {string} service - The service name (rag, embeddings, handwriting, etc.)
 * @returns {string} The provider name to use
 */
function getServiceProvider(service) {
  const providerConfig = getServiceProviderConfig(service);
  return providerConfig.provider;
}

/**
 * Get the model to use for a specific service
 * @param {string} service - The service name (rag, embeddings, handwriting, etc.)
 * @returns {string|null} The model name or null if not specified
 */
function getServiceModel(service) {
  const providerConfig = getServiceProviderConfig(service);
  return providerConfig.model;
}

/**
 * Get the endpoint to use for a specific service
 * @param {string} service - The service name (rag, embeddings, handwriting, etc.)
 * @returns {string|null} The endpoint or null if not specified
 */
function getServiceEndpoint(service) {
  const providerConfig = getServiceProviderConfig(service);
  return providerConfig.endpoint;
}

/**
 * Get the API key for a specific service
 * @param {string} service - The service name (rag, embeddings, handwriting, etc.)
 * @returns {string|null} The API key or null if not found
 */
function getServiceApiKey(service) {
  const provider = getServiceProvider(service);
  return getApiKey(provider);
}

module.exports = {
  getEnvConfig,
  getServiceProviders,
  getApiKey,
  getServiceProvider,
  getServiceApiKey,
  getServiceModel,
  getServiceEndpoint,
  getServiceProviderConfig
}; 