export interface Message {
  role: 'system' | 'user' | 'assistant' | 'function';
  content: string;
  name?: string;
}

export interface CompletionOptions {
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string[];
  functions?: any[];
  function_call?: 'auto' | 'none' | { name: string };
}

export interface LLMService {
  /**
   * Send a request to the language model and get a completion
   * @param prompt The text prompt to send to the model
   * @param options Optional parameters to control generation behavior
   * @returns Promise resolving to the generated text
   */
  complete(prompt: string, options?: CompletionOptions): Promise<string>;

  /**
   * Send a chat-format request to the language model
   * @param messages Array of message objects with role and content
   * @param options Optional parameters to control generation behavior
   * @returns Promise resolving to the model's response message
   */
  chat(messages: Message[], options?: CompletionOptions): Promise<Message>;
  
  /**
   * Stream a chat completion response
   * @param messages Array of message objects with role and content
   * @param options Optional parameters to control generation behavior
   * @param callback Function called with each chunk of generated text
   * @returns Promise that resolves when streaming is complete
   */
  streamChat(
    messages: Message[], 
    options?: CompletionOptions,
    callback?: (chunk: string) => void
  ): Promise<void>;
  
  /**
   * Get the name of the model being used
   */
  getModelName(): string;
  
  /**
   * Get the maximum context length supported by the model
   */
  getMaxContextLength(): number;
}

/**
 * Implementation examples would include:
 * - OpenAILLMService
 * - AnthropicLLMService
 * - LocalLLMService
 */ 