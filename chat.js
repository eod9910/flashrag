const express = require('express');
const router = express.Router();
const settingsService = require('../services/settings');

/**
 * POST /api/chat
 * Process a chat request using the configured API provider and model
 */
router.post('/', async (req, res) => {
  try {
    // Debug log - show what we received
    console.log(`Chat API endpoint hit with ${req.body.messages?.length || 0} messages`);
    
    const { messages } = req.body;
    
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ success: false, error: 'Invalid messages format' });
    }
    
    // Get the provider and model configured for chat service
    const providerConfig = settingsService.getServiceProviderConfig('chat');
    const provider = providerConfig.provider;
    const model = providerConfig.model;
    const apiKey = settingsService.getServiceApiKey('chat');
    
    // Special case - if chat is not in the service providers, we might be running without configured providers
    if (!provider) {
      console.warn('No chat provider configured. Using fallback mock response.');
      return res.json({
        success: true,
        message: {
          role: 'assistant',
          content: "I'm sorry, but no chat provider is configured. Please go to Settings → API & Services to configure a provider and model for the chat service."
        }
      });
    }
    
    if (!apiKey) {
      return res.status(400).json({ 
        success: false, 
        error: `No API key configured for ${provider} provider used by chat service` 
      });
    }
    
    if (!model) {
      return res.status(400).json({ 
        success: false, 
        error: `No model specified for ${provider} provider used by chat service` 
      });
    }
    
    console.log(`Using ${provider} model: ${model} for chat request`);
    
    // Process based on provider
    let response;
    switch (provider.toLowerCase()) {
      case 'gemini':
        // CRITICAL: For Gemini 2.5, we need special handling
        if (model.toLowerCase().includes('2.5')) {
          // REMOVE ALL SYSTEM MESSAGES for Gemini 2.5
          const userMessages = messages.filter(msg => msg.role !== 'system');
          response = await processGemini25ChatRequest(userMessages, model, apiKey);
        } else {
          response = await processGeminiChatRequest(messages, model, apiKey);
        }
        break;
        
      case 'openai':
        response = await processOpenAIChatRequest(messages, model, apiKey);
        break;
        
      case 'anthropic':
        response = await processAnthropicChatRequest(messages, model, apiKey);
        break;
        
      default:
        return res.status(400).json({ 
          success: false, 
          error: `Unsupported provider (${provider}) for chat service` 
        });
    }
    
    res.json({ success: true, message: response });
  } catch (error) {
    console.error('Error processing chat request:', error);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to process chat request',
      details: error.message 
    });
  }
});

/**
 * Process a chat request using Google's Gemini 2.5 API - COMPLETELY NO SYSTEM MESSAGES
 */
async function processGemini25ChatRequest(messages, model, apiKey) {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  
  console.log("Using DEDICATED HANDLER for Gemini 2.5 - NO SYSTEM MESSAGES ALLOWED");
  
  // Initialize the API client
  const genAI = new GoogleGenerativeAI(apiKey);
  const geminiModel = genAI.getGenerativeModel({ model });
  
  const generationConfig = {
    temperature: 0.7,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 8192, // Larger output for Gemini 2.5
  };
  
  try {
    // Format message for Gemini's generateContent API
    const formattedMessages = messages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));
    
    // If empty, add a default message
    if (formattedMessages.length === 0) {
      formattedMessages.push({
        role: 'user',
        parts: [{ text: 'Hello, can you help me with coding?' }]
      });
    }
    
    // Direct generateContent call without any chat session or system instruction
    const response = await geminiModel.generateContent({
      contents: formattedMessages,
      generationConfig
    });
    
    return {
      role: 'assistant',
      content: response.response.text()
    };
  } catch (error) {
    console.error('Error in Gemini 2.5 API call:', error);
    throw new Error(`Gemini 2.5 API error: ${error.message}`);
  }
}

/**
 * Process a chat request using Google's Gemini API (non-2.5 models)
 */
async function processGeminiChatRequest(messages, model, apiKey) {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  
  // Initialize the API client
  const genAI = new GoogleGenerativeAI(apiKey);
  const geminiModel = genAI.getGenerativeModel({ model });
  
  // Configure generation parameters
  const generationConfig = {
    temperature: 0.7,
    topK: 40,
    topP: 0.95,
    maxOutputTokens: 2048,
  };
  
  // Get system messages
  const systemMessages = messages.filter(msg => msg.role === 'system');
  const hasSystemMessage = systemMessages.length > 0;
  
  // Get non-system messages
  const nonSystemMessages = messages.filter(msg => msg.role !== 'system');
  
  try {
    // Format messages for Gemini API
    const formattedMessages = nonSystemMessages.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : msg.role,
      parts: [{ text: msg.content }]
    }));
    
    if (hasSystemMessage) {
      // Use the standard system instruction method
      const chat = geminiModel.startChat({
        generationConfig,
        systemInstruction: systemMessages[0].content,
      });
      
      // Process the conversation
      for (let i = 0; i < nonSystemMessages.length - 1; i++) {
        const msg = nonSystemMessages[i];
        if (msg.role === 'user') {
          await chat.sendMessage(msg.content);
        }
      }
      
      // Send the last user message and get response
      if (nonSystemMessages.length > 0) {
        const lastMsg = nonSystemMessages[nonSystemMessages.length - 1];
        const result = await chat.sendMessage(lastMsg.content);
        const response = result.response;
        
        return {
          role: 'assistant',
          content: response.text()
        };
      } else {
        // No user messages to process
        return {
          role: 'assistant',
          content: "I understand your instructions. What code would you like me to help with?"
        };
      }
    } else {
      // No system message, use normal generateContent
      const result = await geminiModel.generateContent({
        contents: formattedMessages,
        generationConfig,
      });
      
      return {
        role: 'assistant',
        content: result.response.text()
      };
    }
  } catch (error) {
    console.error('Error in Gemini API call:', error);
    
    // Re-throw the error
    throw error;
  }
}

/**
 * Process a chat request using OpenAI API
 */
async function processOpenAIChatRequest(messages, model, apiKey) {
  const { OpenAI } = require('openai');
  
  // Initialize the API client
  const openai = new OpenAI({ apiKey });
  
  // Call the API
  const response = await openai.chat.completions.create({
    model,
    messages,
    temperature: 0.7,
    max_tokens: 2048,
  });
  
  return response.choices[0].message;
}

/**
 * Process a chat request using Anthropic API
 */
async function processAnthropicChatRequest(messages, model, apiKey) {
  const { Anthropic } = require('@anthropic-ai/sdk');
  
  // Initialize the API client
  const anthropic = new Anthropic({ apiKey });
  
  // Format messages for Anthropic
  const formattedMessages = messages.map(msg => ({
    role: msg.role,
    content: msg.content
  }));
  
  // Call the API
  const response = await anthropic.messages.create({
    model,
    messages: formattedMessages,
    max_tokens: 2048,
  });
  
  return {
    role: 'assistant',
    content: response.content[0].text
  };
}

module.exports = router; 