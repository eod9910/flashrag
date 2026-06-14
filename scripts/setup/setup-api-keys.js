const fs = require('fs');
const path = require('path');
const readline = require('readline');
const dotenv = require('dotenv');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const envPath = path.join(__dirname, 'backend', 'server', '.env');

// Function to prompt for input
function prompt(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      resolve(answer);
    });
  });
}

async function setupApiKeys() {
  console.log('='.repeat(50));
  console.log('FlashRAG API Key Setup');
  console.log('='.repeat(50));
  console.log('This script will help you configure your API keys and models for FlashRAG.');
  console.log('The API keys will be stored in the backend/.env file.\n');
  
  // Read current .env file if it exists
  let envConfig = {};
  try {
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      envConfig = dotenv.parse(envContent);
    }
  } catch (error) {
    console.error('Error reading .env file:', error);
  }
  
  // Preserve existing configuration
  const preserveConfig = {
    PORT: envConfig.PORT || '3001',
    NODE_ENV: envConfig.NODE_ENV || 'development',
    LIGHTRAG_API_URL: envConfig.LIGHTRAG_API_URL || 'http://localhost:8000',
    UPLOAD_PATH: envConfig.UPLOAD_PATH || '../../data/documents',
    MAX_FILE_SIZE: envConfig.MAX_FILE_SIZE || '50'
  };

  // 1. OpenAI API Key
  console.log('\nOpenAI API Key Configuration:');
  const openaiApiKey = await prompt('Enter your OpenAI API Key (press Enter to skip): ');
  if (openaiApiKey.trim()) {
    envConfig.OPENAI_API_KEY = openaiApiKey.trim();
  }
  
  // 2. Gemini API Key
  console.log('\nGoogle Gemini API Key Configuration:');
  const geminiApiKey = await prompt('Enter your Google Gemini API Key (press Enter to skip): ');
  if (geminiApiKey.trim()) {
    envConfig.GEMINI_API_KEY = geminiApiKey.trim();
  }
  
  // 3. HuggingFace API Key
  console.log('\nHuggingFace API Key Configuration:');
  const huggingfaceApiKey = await prompt('Enter your HuggingFace API Key (press Enter to skip): ');
  if (huggingfaceApiKey.trim()) {
    envConfig.HUGGINGFACE_API_KEY = huggingfaceApiKey.trim();
  }

  // 4. Service-specific provider configuration
  console.log('\nService-Specific Provider Configuration:');
  console.log('For each service, specify which provider and model to use.');
  console.log('Format: provider:model (e.g., openai:gpt-4, gemini:gemini-1.5-pro)');
  
  const serviceProviders = {};
  
  // RAG service
  const ragProvider = await prompt('RAG Service Provider (optimized for large context windows, press Enter for default): ');
  if (ragProvider.trim()) {
    serviceProviders.rag = ragProvider.trim();
  }
  
  // Embeddings service
  const embeddingsProvider = await prompt('Embeddings Service Provider (press Enter for default): ');
  if (embeddingsProvider.trim()) {
    serviceProviders.embeddings = embeddingsProvider.trim();
  }
  
  // Handwriting service
  const handwritingProvider = await prompt('Handwriting Recognition Service Provider (press Enter for default): ');
  if (handwritingProvider.trim()) {
    serviceProviders.handwriting = handwritingProvider.trim();
  }
  
  // Chat service
  const chatProvider = await prompt('Chat Service Provider (press Enter for default): ');
  if (chatProvider.trim()) {
    serviceProviders.chat = chatProvider.trim();
  }
  
  // Only save if we have any service provider mappings
  if (Object.keys(serviceProviders).length > 0) {
    envConfig.SERVICE_PROVIDERS = JSON.stringify(serviceProviders);
  }

  // Write updated .env file
  try {
    let newEnvContent = '# Environment variables for FlashRAG Backend\n\n';
    
    // First write the essential server config
    for (const [key, value] of Object.entries(preserveConfig)) {
      newEnvContent += `${key}=${value}\n`;
    }
    
    newEnvContent += '\n# API keys\n';
    if (envConfig.OPENAI_API_KEY) {
      newEnvContent += `OPENAI_API_KEY=${envConfig.OPENAI_API_KEY}\n`;
    }
    if (envConfig.GEMINI_API_KEY) {
      newEnvContent += `GEMINI_API_KEY=${envConfig.GEMINI_API_KEY}\n`;
    }
    if (envConfig.HUGGINGFACE_API_KEY) {
      newEnvContent += `HUGGINGFACE_API_KEY=${envConfig.HUGGINGFACE_API_KEY}\n`;
    }
    
    newEnvContent += '\n# Service-specific provider mappings\n';
    if (envConfig.SERVICE_PROVIDERS) {
      newEnvContent += `SERVICE_PROVIDERS=${envConfig.SERVICE_PROVIDERS}\n`;
    }
    
    // Create directories if they don't exist
    const dir = path.dirname(envPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(envPath, newEnvContent);
    console.log('\nAPI keys and service configurations saved successfully!');
  } catch (error) {
    console.error('Error writing .env file:', error);
  }
  
  rl.close();
}

// Run the setup
setupApiKeys(); 