const OpenAI = require('openai');
const axios = require('axios');
const { Logger } = require('./logger');

class LLMService {
  constructor(credentials) {
    this.logger = new Logger('LLMService');
    this.providers = {};
    
    // Initialize providers
    if (credentials.openai?.apiKey || process.env.OPENAI_API_KEY) {
      this.providers.openai = {
        client: new OpenAI({ apiKey: credentials.openai?.apiKey || process.env.OPENAI_API_KEY }),
        model: credentials.openai?.model || 'gpt-4-turbo-preview',
        priority: 1
      };
    }
    
    if (credentials.openrouter?.apiKey || process.env.OPENROUTER_API_KEY) {
      this.providers.openrouter = {
        apiKey: credentials.openrouter?.apiKey || process.env.OPENROUTER_API_KEY,
        model: credentials.openrouter?.model || 'anthropic/claude-3-haiku',
        baseURL: 'https://openrouter.ai/api/v1',
        priority: 2
      };
    }
    
    if (credentials.nvidia?.apiKey || process.env.NVIDIA_API_KEY) {
      this.providers.nvidia = {
        apiKey: credentials.nvidia?.apiKey || process.env.NVIDIA_API_KEY,
        model: credentials.nvidia?.model || 'meta/llama-3.1-405b-instruct',
        baseURL: 'https://integrate.api.nvidia.com/v1',
        priority: 3
      };
    }
    
    if (credentials.gemini?.apiKey || process.env.GEMINI_API_KEY) {
      this.providers.gemini = {
        apiKey: credentials.gemini?.apiKey || process.env.GEMINI_API_KEY,
        model: 'gemini-pro',
        priority: 4
      };
    }
    
    // Sort providers by priority
    this.sortedProviders = Object.keys(this.providers).sort((a, b) => 
      this.providers[a].priority - this.providers[b].priority
    );
    
    this.logger.info(`LLM Service initialized with providers: ${this.sortedProviders.join(', ')}`);
  }

  async generateText(prompt, options = {}) {
    const { maxTokens = 1000, temperature = 0.7, provider = null } = options;
    
    // Try specified provider first, then fallback to priority order
    const providersToTry = provider ? [provider] : this.sortedProviders;
    
    for (const providerName of providersToTry) {
      try {
        this.logger.info(`Trying LLM provider: ${providerName}`);
        const result = await this.callProvider(providerName, prompt, { maxTokens, temperature });
        return result;
      } catch (error) {
        this.logger.warn(`${providerName} failed: ${error.message}`);
        continue;
      }
    }
    
    // If all providers fail, return a simulated response
    this.logger.error('All LLM providers failed, using simulation');
    return this.simulateResponse(prompt);
  }

  async callProvider(providerName, prompt, options) {
    const provider = this.providers[providerName];
    
    switch (providerName) {
      case 'openai':
        return await this.callOpenAI(provider, prompt, options);
      
      case 'openrouter':
        return await this.callOpenRouter(provider, prompt, options);
      
      case 'nvidia':
        return await this.callNVIDIA(provider, prompt, options);
      
      case 'gemini':
        return await this.callGemini(provider, prompt, options);
      
      default:
        throw new Error(`Unknown provider: ${providerName}`);
    }
  }

  async callOpenAI(provider, prompt, options) {
    const response = await provider.client.chat.completions.create({
      model: provider.model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens,
      temperature: options.temperature
    });
    
    return response.choices[0].message.content;
  }

  async callOpenRouter(provider, prompt, options) {
    const response = await axios.post(`${provider.baseURL}/chat/completions`, {
      model: provider.model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens,
      temperature: options.temperature
    }, {
      headers: {
        'Authorization': `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    return response.data.choices[0].message.content;
  }

  async callNVIDIA(provider, prompt, options) {
    const response = await axios.post(`${provider.baseURL}/chat/completions`, {
      model: provider.model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: options.maxTokens,
      temperature: options.temperature,
      stream: false
    }, {
      headers: {
        'Authorization': `Bearer ${provider.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    return response.data.choices[0].message.content;
  }

  async callGemini(provider, prompt, options) {
    // Note: This is a simplified implementation. 
    // In production, you'd use the official Google AI SDK
    const response = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/${provider.model}:generateContent?key=${provider.apiKey}`, {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        maxOutputTokens: options.maxTokens,
        temperature: options.temperature
      }
    });
    
    return response.data.candidates[0].content.parts[0].text;
  }

  simulateResponse(prompt) {
    // Simple simulation for when all providers fail
    const responses = [
      "This is a simulated response. Please configure an LLM provider for better results.",
      "AI-generated content would appear here. Configure OpenAI, OpenRouter, NVIDIA, or Gemini API.",
      "Content generation is currently simulated. Set up your preferred LLM provider."
    ];
    
    return responses[Math.floor(Math.random() * responses.length)];
  }

  getAvailableProviders() {
    return this.sortedProviders;
  }

  isProviderAvailable(providerName) {
    return this.providers[providerName] !== undefined;
  }
}

module.exports = { LLMService };