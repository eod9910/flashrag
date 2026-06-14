const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

// Middleware to check authentication (placeholder - implement proper auth)
const checkAuth = (req, res, next) => {
  // In a production app, add proper authentication validation
  next();
};

/**
 * GET /api/settings
 * Get application settings
 */
router.get('/', checkAuth, (req, res) => {
  try {
    // Read .env file from the server
    const envPath = path.resolve(__dirname, '../../.env');
    const envConfig = dotenv.parse(fs.readFileSync(envPath));
    
    // Return only safe settings (not all env variables)
    const safeSettings = {
      hasOpenAIKey: !!envConfig.OPENAI_API_KEY,
      hasGeminiKey: !!envConfig.GEMINI_API_KEY,
      hasHuggingFaceKey: !!envConfig.HUGGINGFACE_API_KEY,
      // Service-specific provider mappings (if they exist)
      serviceProviders: envConfig.SERVICE_PROVIDERS ? JSON.parse(envConfig.SERVICE_PROVIDERS) : {
        rag: 'gemini',
        embeddings: 'openai',
        handwriting: 'openai'
      }
    };
    
    res.json({ success: true, settings: safeSettings });
  } catch (error) {
    console.error('Error reading settings:', error);
    res.status(500).json({ success: false, error: 'Failed to read settings' });
  }
});

/**
 * POST /api/settings/apikeys
 * Save API keys to the .env file
 */
router.post('/apikeys', checkAuth, (req, res) => {
  try {
    const { openaiApiKey, geminiApiKey, huggingfaceApiKey } = req.body;
    
    // Path to .env file
    const envPath = path.resolve(__dirname, '../../.env');
    
    // Read existing .env file
    let envContent = '';
    try {
      envContent = fs.readFileSync(envPath, 'utf8');
    } catch (err) {
      // If file doesn't exist, create template
      envContent = '# Environment variables for FlashRAG Backend\n\n';
    }
    
    // Parse existing content
    const envConfig = dotenv.parse(envContent);
    
    // Update values (only if provided)
    if (openaiApiKey) {
      envConfig.OPENAI_API_KEY = openaiApiKey;
    }
    
    if (geminiApiKey) {
      envConfig.GEMINI_API_KEY = geminiApiKey;
    }
    
    if (huggingfaceApiKey) {
      envConfig.HUGGINGFACE_API_KEY = huggingfaceApiKey;
    }
    
    // Convert back to .env format
    let newEnvContent = '# Environment variables for FlashRAG Backend\n\n';
    for (const [key, value] of Object.entries(envConfig)) {
      newEnvContent += `${key}=${value}\n`;
    }
    
    // Write back to .env file
    fs.writeFileSync(envPath, newEnvContent);
    
    res.json({ success: true, message: 'API keys updated successfully' });
  } catch (error) {
    console.error('Error saving API keys:', error);
    res.status(500).json({ success: false, error: 'Failed to save API keys' });
  }
});

/**
 * POST /api/settings/service-providers
 * Configure API providers for services AND LightRAG embedding settings.
 */
router.post('/service-providers', checkAuth, (req, res) => {
  try {
    // Extract known settings from request body
    const { 
        serviceProviders, 
        lightragEmbeddingProvider, 
        lightragEmbeddingModel, 
        lightragEmbeddingApiKey 
    } = req.body;
    
    let lightragConfigChanged = false; // Flag to signal restart needed

    console.log('[Save Settings] Received request body:', req.body);
    
    // Validate serviceProviders if present
    if (serviceProviders && typeof serviceProviders !== 'object') {
        console.error('[Save Settings] Invalid serviceProviders data received:', serviceProviders);
        return res.status(400).json({ success: false, error: 'Invalid service providers configuration' });
    }
    
    // Path to .env file
    const envPath = path.resolve(__dirname, '../../.env');
    
    // Read existing .env file
    let envContent = '';
    try {
      envContent = fs.readFileSync(envPath, 'utf8');
    } catch (err) {
      envContent = '# Environment variables for FlashRAG Backend\n\n';
    }
    
    // Parse existing content
    const envConfig = dotenv.parse(envContent);
    
    // Update SERVICE_PROVIDERS if provided
    if (serviceProviders) {
        console.log('[Save Settings] Stringifying and saving to SERVICE_PROVIDERS:', JSON.stringify(serviceProviders));
        // Check if changed (optional, but good practice)
        if (envConfig.SERVICE_PROVIDERS !== JSON.stringify(serviceProviders)) {
             envConfig.SERVICE_PROVIDERS = JSON.stringify(serviceProviders);
             // console.log('[Save Settings] SERVICE_PROVIDERS updated.');
             // Service provider changes don't require LightRAG restart
        }
    }

    // --- Update LightRAG Specific Settings --- 
    // Use the specific env variable names LightRAG expects

    if (lightragEmbeddingProvider !== undefined && envConfig.EMBEDDING_BINDING !== lightragEmbeddingProvider) {
        console.log(`[Save Settings] Updating EMBEDDING_BINDING to: ${lightragEmbeddingProvider}`);
        envConfig.EMBEDDING_BINDING = lightragEmbeddingProvider;
        lightragConfigChanged = true;
    }
    
    if (lightragEmbeddingModel !== undefined && envConfig.EMBEDDING_MODEL !== lightragEmbeddingModel) {
        console.log(`[Save Settings] Updating EMBEDDING_MODEL to: ${lightragEmbeddingModel}`);
        envConfig.EMBEDDING_MODEL = lightragEmbeddingModel;
        lightragConfigChanged = true;
    }
    
    // Only update API key if explicitly provided in the request
    if (lightragEmbeddingApiKey !== undefined && lightragEmbeddingApiKey !== '' && envConfig.EMBEDDING_API_KEY !== lightragEmbeddingApiKey) {
        console.log(`[Save Settings] Updating EMBEDDING_API_KEY.`);
        envConfig.EMBEDDING_API_KEY = lightragEmbeddingApiKey;
        lightragConfigChanged = true;
    } else if (lightragEmbeddingApiKey === '' && envConfig.EMBEDDING_API_KEY) {
        // Allow clearing the key from the UI
        console.log(`[Save Settings] Clearing EMBEDDING_API_KEY.`);
        delete envConfig.EMBEDDING_API_KEY; // Remove the key if cleared in UI
        lightragConfigChanged = true;
    }
    // ------------------------------------------
    
    // Convert back to .env format
    let newEnvContent = '# Environment variables for FlashRAG Backend\n\n';
    for (const [key, value] of Object.entries(envConfig)) {
      // Ensure SERVICE_PROVIDERS JSON is properly handled (no extra quotes)
      if (key === 'SERVICE_PROVIDERS' && typeof value === 'string') {
          newEnvContent += `${key}=${value}\n`; // Already stringified
      } else if (value !== undefined && value !== null) { // Avoid writing undefined/null
         newEnvContent += `${key}=${value}\n`;
      }
    }
    
    // Write back to .env file
    fs.writeFileSync(envPath, newEnvContent);
    
    res.json({ 
      success: true, 
      message: 'Settings updated successfully.' + (lightragConfigChanged ? ' LightRAG restart required.' : ''),
      serviceProviders: serviceProviders || (envConfig.SERVICE_PROVIDERS ? JSON.parse(envConfig.SERVICE_PROVIDERS) : {}), // Return current state
      lightragConfigChanged // Send the flag back to the frontend
    });
  } catch (error) {
    console.error('Error saving settings:', error);
    res.status(500).json({ success: false, error: 'Failed to save settings' });
  }
});

module.exports = router; 