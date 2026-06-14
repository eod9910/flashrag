/**
 * Gemini 2.5 Setup Script
 * This script configures the backend to use Gemini 2.5 models for chat functionality
 */
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const ENV_FILE_PATH = path.join(__dirname, 'backend/server/.env');

// Check if .env file exists
function checkEnvFile() {
  if (!fs.existsSync(ENV_FILE_PATH)) {
    console.log('\n❌ .env file not found. Creating a new one...');
    fs.writeFileSync(ENV_FILE_PATH, '');
    return {};
  }
  
  // Parse existing .env file
  const envContent = fs.readFileSync(ENV_FILE_PATH, 'utf8');
  const envConfig = {};
  
  envContent.split('\n').forEach(line => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      const value = match[2].trim();
      envConfig[key] = value;
    }
  });
  
  return envConfig;
}

// Save the updated configuration
function saveConfig(config) {
  let envContent = '';
  
  // Convert config to string
  Object.keys(config).forEach(key => {
    envContent += `${key}=${config[key]}\n`;
  });
  
  // Write to file
  fs.writeFileSync(ENV_FILE_PATH, envContent);
  console.log('\n✅ Configuration saved successfully!\n');
}

async function main() {
  console.log('\n🔑 Gemini 2.5 Setup Script');
  console.log('This will configure your backend to use Gemini 2.5 for chat functionality');
  console.log('======================================================\n');
  
  // Load existing configuration
  const config = checkEnvFile();
  
  // Ensure we have the Gemini API key
  const askGeminiApiKey = () => {
    return new Promise((resolve) => {
      rl.question('\n📋 Enter your Google Gemini API key: ', (apiKey) => {
        if (!apiKey.trim()) {
          console.log('❌ API key cannot be empty. Please try again.');
          resolve(askGeminiApiKey());
        } else {
          resolve(apiKey.trim());
        }
      });
    });
  };
  
  if (!config.GEMINI_API_KEY) {
    config.GEMINI_API_KEY = await askGeminiApiKey();
  } else {
    const useExisting = await new Promise((resolve) => {
      rl.question(`\n📋 Existing Gemini API key found (${config.GEMINI_API_KEY.substring(0, 5)}...). Use this key? (Y/n): `, (answer) => {
        resolve(answer.toLowerCase() !== 'n');
      });
    });
    
    if (!useExisting) {
      config.GEMINI_API_KEY = await askGeminiApiKey();
    }
  }
  
  // Configure service providers
  const geminiModel = await new Promise((resolve) => {
    rl.question('\n📋 Which Gemini 2.5 model do you want to use? (flash/pro) [default: flash]: ', (model) => {
      const sanitizedModel = model.trim().toLowerCase();
      if (sanitizedModel === 'pro') {
        resolve('gemini-2.5-pro');
      } else {
        resolve('gemini-2.5-flash');
      }
    });
  });
  
  // Parse existing service providers if present
  let serviceProviders = {};
  if (config.SERVICE_PROVIDERS) {
    try {
      serviceProviders = JSON.parse(config.SERVICE_PROVIDERS);
    } catch (error) {
      console.log('⚠️ Warning: Could not parse existing SERVICE_PROVIDERS. Creating a new configuration.');
    }
  }
  
  // Update the chat provider to use Gemini 2.5
  serviceProviders.chat = `gemini:${geminiModel}`;
  
  // Set defaults for other services if they don't exist
  if (!serviceProviders.rag) {
    serviceProviders.rag = 'gemini:gemini-1.5-pro';
  }
  
  if (!serviceProviders.embeddings) {
    serviceProviders.embeddings = 'openai:text-embedding-3-small';
  }
  
  if (!serviceProviders.handwriting) {
    serviceProviders.handwriting = 'openai:gpt-4-vision';
  }
  
  // Save the updated service providers configuration
  config.SERVICE_PROVIDERS = JSON.stringify(serviceProviders);
  
  // Ensure other necessary variables are present
  if (!config.PORT) config.PORT = '3001';
  if (!config.NODE_ENV) config.NODE_ENV = 'development';
  if (!config.UPLOAD_PATH) config.UPLOAD_PATH = '../../data/documents';
  if (!config.MAX_FILE_SIZE) config.MAX_FILE_SIZE = '50';
  
  // Save the configuration
  saveConfig(config);
  
  console.log(`✅ Configured chat to use: ${geminiModel}`);
  console.log('\n🚀 Setup Complete!');
  console.log('To start the application:');
  console.log('1. Run the backend: cd backend && npm start');
  console.log('2. Run the frontend: cd frontend && npm run dev');
  console.log('\nThank you for using FlashRAG with Gemini 2.5!');
  
  rl.close();
}

main().catch(err => {
  console.error('Error:', err);
  rl.close();
}); 