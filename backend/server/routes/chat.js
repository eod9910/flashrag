const express = require('express');
const router = express.Router();
const settingsService = require('../services/settings');
const lightragService = require('../services/lightragService'); // Import LightRAG Service
const logger = require('../config/logger'); // Use the correct logger path

/**
 * POST /api/chat
 * Process a chat request using the configured API provider and model OR LightRAG
 */
router.post('/', async (req, res) => {
  logger.info("--- Received request to /api/chat ---");
  try {
    // Extract messages AND queryType from the request body
    const { messages, queryType, systemInstruction, isErrorCheck } = req.body;
    logger.info(`Query Type: ${queryType}`);
    logger.info(`Messages received count: ${messages?.length}`);
    logger.info(`isErrorCheck: ${isErrorCheck}`);
    
    if (!messages || !Array.isArray(messages)) {
      logger.error("Invalid messages format received.");
      return res.status(400).json({ success: false, error: 'Invalid messages format' });
    }

    // --- LightRAG Document Query Logic --- 
    if (queryType === 'document_query') {
        logger.info("Processing as document_query...");
        
        // Extract last user message as the query
        const userMessages = messages.filter(m => m.role === 'user');
        const userQuery = userMessages.length > 0 ? userMessages[userMessages.length - 1].content : '';
        
        // Use messages *before* the last user message as history
        const history = messages.slice(0, messages.length - 1);
        
        if (!userQuery) {
            logger.warn("Document query request received, but no user query found in messages.");
            return res.status(400).json({ success: false, error: 'No user query provided for document search.' });
        }
        
        try {
            logger.info(`Sending query to LightRAG: "${userQuery.substring(0, 50)}..."`);
            const lightragAnswer = await lightragService.runQuery(userQuery, history);
            logger.info(`Received response from LightRAG.`);
            
            const responseMessage = {
                role: 'assistant',
                content: lightragAnswer
            };
            
            return res.json({ success: true, message: responseMessage });
            
        } catch(lightragError) {
            logger.error(`Error querying LightRAG: ${lightragError.message}`);
            logger.error(lightragError.stack); // Log stack for more details
             return res.status(500).json({ 
                success: false, 
                error: 'Failed to query documents via LightRAG',
                details: lightragError.message 
             });
        }
    }
    // --- End LightRAG Logic ---
    
    // --- Default Chat Logic (Gemini, OpenAI, etc.) ---
    logger.info("Processing as standard chat request...");
    
    // Get the provider and model configured for chat service
    logger.info("Getting chat service config...");
    const providerConfig = settingsService.getServiceProviderConfig('chat');
    const provider = providerConfig.provider;
    const model = providerConfig.model;
    const apiKey = settingsService.getServiceApiKey('chat');
    logger.info(`Provider: ${provider}, Model: ${model}, API Key Found: ${!!apiKey}`);
    
    // Special case - if chat is not in the service providers, we might be running without configured providers
    if (!provider) {
      logger.warn('No chat provider configured. Using fallback mock response.');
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
    
    logger.info(`Attempting to use ${provider} model: ${model} for chat request`);
    
    // Prepare messages for the LLM API
    // Combine systemInstruction (if present) with user/assistant messages
    let apiMessages = [];
    if (systemInstruction) {
        apiMessages.push({ role: 'system', content: systemInstruction });
        logger.info("Prepended system instruction to API messages.");
    }
    apiMessages = apiMessages.concat(messages); // Add the rest of the messages


    // Process based on provider
    let response;
    switch (provider.toLowerCase()) {
      case 'gemini':
        // Pass apiMessages which includes the system instruction if provided
        response = await processGeminiChatRequest(apiMessages, model, apiKey, isErrorCheck);
        break;
        
      case 'openai':
        response = await processOpenAIChatRequest(apiMessages, model, apiKey, isErrorCheck);
        break;
        
      case 'anthropic': // Placeholder, needs implementation if used
         logger.warn('Anthropic chat processing not fully implemented in this handler.');
         response = await processAnthropicChatRequest(apiMessages, model, apiKey);
         break;
        
      default:
        return res.status(400).json({ 
          success: false, 
          error: `Unsupported provider (${provider}) for chat service` 
        });
    }
    
    res.json({ success: true, message: response });
    // --- End Default Chat Logic ---

  } catch (error) {
    logger.error('!!! Error processing chat request in MAIN handler:', error);
    logger.error(error.stack);
    res.status(500).json({ 
      success: false, 
      error: 'Failed to process chat request',
      details: error.message 
    });
  }
});

/**
 * Process a chat request using Google's Gemini API
 */
async function processGeminiChatRequest(messages, model, apiKey, isErrorCheck = false) {
  logger.info("--- Entered processGeminiChatRequest ---");
  logger.info(`isErrorCheck flag: ${isErrorCheck}`);
  const { GoogleGenerativeAI, HarmCategory, HarmBlockThreshold } = require('@google/generative-ai');

  const genAI = new GoogleGenerativeAI(apiKey);
  // Remove models/ prefix if present for Gemini API
  const cleanModelName = model.startsWith('models/') ? model.substring(7) : model;
  logger.info(`Using clean model name: ${cleanModelName}`);

  const geminiModel = genAI.getGenerativeModel(
    { model: cleanModelName },
    // Request specific API version if needed, e.g., v1beta
    { apiVersion: 'v1beta' } 
  );
  logger.info(`Initialized Gemini model with apiVersion: v1beta`);

  const generationConfig = {
    // Adjust temperature based on use case; lower for error checks?
    temperature: isErrorCheck ? 0.2 : 0.7, 
    topK: 1, // Reduce variability for error checks?
    topP: isErrorCheck ? 0.9 : 0.95,
    maxOutputTokens: 8192, 
  };
  logger.info("Generation Config:", generationConfig);

  // Separate system instruction from history messages
  const systemInstructionMessage = messages.find(msg => msg.role === 'system');
  const historyMessages = messages.filter(msg => msg.role !== 'system');

  // Format history messages for Gemini API
  const history = historyMessages.map(msg => ({
    role: msg.role === 'assistant' ? 'model' : 'user', // Map assistant to model, user to user
    parts: [{ text: msg.content }]
  })); 

  // Ensure history always ends with a user message if not empty
  // Gemini requires history to be strictly alternating user/model
  let validHistory = [];
  let expectedRole = 'user';
  for (const msg of history) {
      if (msg.role === expectedRole) {
          validHistory.push(msg);
          expectedRole = (expectedRole === 'user' ? 'model' : 'user');
      }
      // If the sequence is broken, truncate here or log a warning?
      // For now, we just take the valid alternating sequence from the start.
      else {
          logger.warn(`History sequence broken at message: ${JSON.stringify(msg)}. Expected role: ${expectedRole}. Truncating history.`);
          break; 
      }
  }
  
  // The last message in the *original* list (excluding system) is the one to send
  const lastMessage = historyMessages.length > 0 ? historyMessages[historyMessages.length - 1] : null;
  const lastMessageContent = lastMessage?.content || ""; // Default if no user message?
  
  // Remove the last message from the validHistory *if* it's the same one we're sending
  if (validHistory.length > 0 && 
      validHistory[validHistory.length - 1].role === 'user' && 
      lastMessage?.role === 'user') 
  {
      validHistory.pop(); 
      logger.info("Popped last user message from validHistory for startChat.");
  } else if (validHistory.length > 0 && validHistory[validHistory.length - 1].role === 'model' && lastMessage?.role === 'assistant') {
      // This case shouldn't happen if the last message is always user, but handle defensively
       logger.warn("History ended with model message, but last original message was assistant? Check logic.");
  }
  
  logger.info("Valid History for startChat:", JSON.stringify(validHistory.slice(-6), null, 2)); // Log last few history items

  const systemInstruction = systemInstructionMessage 
      ? { role: 'system', parts: [{ text: systemInstructionMessage.content }] }
      : undefined;
  
   if (systemInstruction) {
      logger.info("System Instruction:", systemInstruction.parts[0].text.substring(0, 100) + "...");
  } else {
      logger.info("No System Instruction found.");
  }

  try {
    logger.info("Calling geminiModel.startChat...");
    const chatConfig = {
        history: validHistory,
        generationConfig,
         // Safety settings (adjust as needed)
        safetySettings: [
            { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
            { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
            { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
            { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE },
        ],
    };
    // Add systemInstruction only if content exists
    if (systemInstruction) {
        chatConfig.systemInstruction = systemInstruction;
    }

    const chat = geminiModel.startChat(chatConfig);
    logger.info("Chat started. Sending last message...");
    logger.info("Last Message Content:", lastMessageContent.substring(0, 100) + "...");

    // Send the last message content and get response
    if (lastMessageContent) {
      const result = await chat.sendMessage(lastMessageContent);
      logger.info("sendMessage successful.");
      const response = result.response;
      const responseText = response.text();
      logger.info("Gemini Raw Response Text:", responseText.substring(0, 200) + "...");
      
      // Handle potential safety blocks
      if (response.promptFeedback?.blockReason) {
          logger.error(`Gemini response blocked due to safety settings: ${response.promptFeedback.blockReason}`);
          throw new Error(`Content blocked by safety settings: ${response.promptFeedback.blockReason}`);
      }
      
      return {
        role: 'assistant',
        content: responseText
      };
    } else {
      logger.warn("No last message content found to send.");
      return {
          role: 'assistant',
          content: "I seem to have lost the last message. Could you please repeat?"
      };
    }

  } catch (error) {
    logger.error('!!! Error in Gemini API call (startChat/sendMessage):', error);
    // Extract more details if available (e.g., from error.response for HTTP errors)
    const details = error.response?.data?.error?.message || error.message;
    logger.error('Error details:', details);
    throw new Error(`Gemini API Error: ${details}`);
  }
}

/**
 * Process a chat request using OpenAI API
 */
async function processOpenAIChatRequest(messages, model, apiKey, isErrorCheck = false) {
  logger.info("--- Entered processOpenAIChatRequest ---");
  logger.info(`isErrorCheck flag: ${isErrorCheck}`);
  const { OpenAI } = require('openai');
  
  // Initialize the API client
  const openai = new OpenAI({ apiKey });
  
  const requestPayload = {
    model,
    messages,
    // Adjust temperature based on use case
    temperature: isErrorCheck ? 0.2 : 0.7, 
    max_tokens: isErrorCheck ? 1024 : 4096, // Lower max tokens for focused error check?
    // Consider adding response_format for error checks if needed
    // response_format: isErrorCheck ? { type: "json_object" } : undefined, 
  };
  logger.info("OpenAI Request Payload:", JSON.stringify(requestPayload, null, 2));
  
  try {
    // Call the API
    const response = await openai.chat.completions.create(requestPayload);
    logger.info("OpenAI Response received.");
    logger.debug("OpenAI Full Response:", JSON.stringify(response, null, 2));
    
    if (!response.choices || response.choices.length === 0 || !response.choices[0].message) {
      logger.error('Invalid response structure from OpenAI API.');
      throw new Error('Invalid response structure from OpenAI API.');
    }
    
    // Return the message object
    return response.choices[0].message; // Contains { role: 'assistant', content: '...' }

  } catch (error) {
    logger.error('!!! Error in OpenAI API call:', error);
    const details = error.response?.data?.error?.message || error.message;
    logger.error('Error details:', details);
    throw new Error(`OpenAI API Error: ${details}`);
  }
}


/**
 * Process a chat request using Anthropic API (Placeholder - Needs Implementation)
 */
async function processAnthropicChatRequest(messages, model, apiKey) {
    logger.warn("Anthropic processing is not fully implemented.");
    // Placeholder implementation
    // const { Anthropic } = require('@anthropic-ai/sdk');
    // const anthropic = new Anthropic({ apiKey });
    // ... format messages and call API ...
    return {
        role: 'assistant',
        content: `Anthropic (${model}) response placeholder.`
    };
}

module.exports = router; 