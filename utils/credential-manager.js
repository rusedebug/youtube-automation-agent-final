const fs = require('fs').promises;
const path = require('path');
const { google } = require('googleapis');
const axios = require('axios');
const inquirer = require('inquirer');
const chalk = require('chalk');
const { Logger } = require('./logger');

class CredentialManager {
  constructor() {
    this.logger = new Logger('CredentialManager');
    this.credentialsPath = path.join(__dirname, '..', 'config', 'credentials.json');
    this.tokensPath = path.join(__dirname, '..', 'config', 'tokens.json');
    this.credentials = {};
    this.tokens = {};
  }

  async initialize() {
    try {
      await this.loadCredentials();
      await this.loadTokens();
      return true;
    } catch (error) {
      this.logger.error('Failed to initialize credentials:', error);
      return false;
    }
  }

  async loadCredentials() {
    try {
      const data = await fs.readFile(this.credentialsPath, 'utf8');
      this.credentials = JSON.parse(data);
    } catch (error) {
      this.credentials = {};
    }
  }

  async loadTokens() {
    try {
      const data = await fs.readFile(this.tokensPath, 'utf8');
      this.tokens = JSON.parse(data);
    } catch (error) {
      this.tokens = {};
    }
  }

  async saveCredentials() {
    await fs.mkdir(path.dirname(this.credentialsPath), { recursive: true });
    await fs.writeFile(this.credentialsPath, JSON.stringify(this.credentials, null, 2));
  }

  async saveTokens() {
    await fs.mkdir(path.dirname(this.tokensPath), { recursive: true });
    await fs.writeFile(this.tokensPath, JSON.stringify(this.tokens, null, 2));
  }

  // YouTube API Authentication
  async setupYouTubeCredentials() {
    console.log(chalk.cyan('\n🎬 YouTube API Setup'));
    console.log(chalk.gray('You need to create a YouTube Data API project in Google Cloud Console'));
    console.log(chalk.gray('Visit: https://console.cloud.google.com/'));
    
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'clientId',
        message: 'Enter your YouTube API Client ID:',
        validate: input => input.length > 0 || 'Client ID is required'
      },
      {
        type: 'password',
        name: 'clientSecret',
        message: 'Enter your YouTube API Client Secret:',
        validate: input => input.length > 0 || 'Client Secret is required'
      },
      {
        type: 'input',
        name: 'redirectUri',
        message: 'Enter your redirect URI:',
        default: 'http://localhost:8080/oauth2callback'
      }
    ]);

    this.credentials.youtube = {
      client_id: answers.clientId,
      client_secret: answers.clientSecret,
      redirect_uris: [answers.redirectUri]
    };

    await this.saveCredentials();
    
    // Authenticate and get tokens
    await this.authenticateYouTube();
    
    console.log(chalk.green('✅ YouTube credentials configured successfully!'));
  }

  async authenticateYouTube() {
    const oauth2Client = new google.auth.OAuth2(
      this.credentials.youtube.client_id,
      this.credentials.youtube.client_secret,
      this.credentials.youtube.redirect_uris[0]
    );

    const scopes = [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/yt-analytics.readonly'
    ];

    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
    });

    console.log(chalk.cyan('\n🔗 Please visit this URL to authorize the application:'));
    console.log(chalk.blue(authUrl));

    const { code } = await inquirer.prompt([
      {
        type: 'input',
        name: 'code',
        message: 'Enter the authorization code:',
        validate: input => input.length > 0 || 'Authorization code is required'
      }
    ]);

    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    this.tokens.youtube = tokens;
    await this.saveTokens();

    console.log(chalk.green('✅ YouTube authentication completed!'));
  }

  getYouTubeAuth() {
    if (!this.credentials.youtube || !this.tokens.youtube) {
      throw new Error('YouTube credentials not configured');
    }

    const oauth2Client = new google.auth.OAuth2(
      this.credentials.youtube.client_id,
      this.credentials.youtube.client_secret,
      this.credentials.youtube.redirect_uris[0]
    );

    oauth2Client.setCredentials(this.tokens.youtube);
    return oauth2Client;
  }

  getYouTubeClient() {
    const auth = this.getYouTubeAuth();
    return google.youtube({ version: 'v3', auth });
  }

  // OpenAI API Setup
  async setupOpenAICredentials() {
    console.log(chalk.cyan('\n🤖 OpenAI API Setup'));
    console.log(chalk.gray('Get your API key from: https://platform.openai.com/api-keys'));
    
    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'apiKey',
        message: 'Enter your OpenAI API Key:',
        validate: input => input.startsWith('sk-') || 'Invalid OpenAI API key format'
      },
      {
        type: 'list',
        name: 'model',
        message: 'Select your preferred model:',
        choices: [
          'gpt-4-turbo-preview',
          'gpt-4',
          'gpt-3.5-turbo',
          'gpt-3.5-turbo-16k'
        ],
        default: 'gpt-4-turbo-preview'
      }
    ]);

    this.credentials.openai = {
      apiKey: answers.apiKey,
      model: answers.model
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ OpenAI credentials configured successfully!'));
  }

  // OpenRouter API Setup
  async setupOpenRouterCredentials() {
    console.log(chalk.cyan('\n🔄 OpenRouter API Setup'));
    console.log(chalk.gray('Get your API key from: https://openrouter.ai/keys'));
    
    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'apiKey',
        message: 'Enter your OpenRouter API Key:',
        validate: input => input.length > 0 || 'API key is required'
      },
      {
        type: 'list',
        name: 'model',
        message: 'Select your preferred model:',
        choices: [
          'anthropic/claude-3-haiku',
          'anthropic/claude-3-sonnet',
          'meta-llama/llama-3.1-405b-instruct',
          'openai/gpt-4o-mini',
          'openai/gpt-4o',
          'google/gemini-pro-1.5'
        ],
        default: 'anthropic/claude-3-haiku'
      }
    ]);

    this.credentials.openrouter = {
      apiKey: answers.apiKey,
      model: answers.model
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ OpenRouter credentials configured successfully!'));
  }

  // NVIDIA API Setup
  async setupNvidiaCredentials() {
    console.log(chalk.cyan('\n🖥️  NVIDIA API Setup'));
    console.log(chalk.gray('Get your API key from: https://build.nvidia.com/'));
    
    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'apiKey',
        message: 'Enter your NVIDIA API Key:',
        validate: input => input.length > 0 || 'API key is required'
      },
      {
        type: 'list',
        name: 'model',
        message: 'Select your preferred model:',
        choices: [
          'meta/llama-3.1-405b-instruct',
          'meta/llama-3.1-70b-instruct',
          'meta/llama-3.1-8b-instruct',
          'nvidia/llama-3.1-nemotron-70b-instruct'
        ],
        default: 'meta/llama-3.1-405b-instruct'
      }
    ]);

    this.credentials.nvidia = {
      apiKey: answers.apiKey,
      model: answers.model
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ NVIDIA credentials configured successfully!'));
  }

  // CVoice.ai Setup
  async setupCVoiceCredentials() {
    console.log(chalk.cyan('\n🎙️  CVoice.ai Setup'));
    console.log(chalk.gray('Get your API key from: https://cvoice.ai/'));
    console.log(chalk.gray('Note: CVoice.ai offers a free tier for basic usage'));
    
    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'apiKey',
        message: 'Enter your CVoice.ai API Key:',
        validate: input => input.length > 0 || 'API key is required'
      },
      {
        type: 'list',
        name: 'voice',
        message: 'Select your preferred voice:',
        choices: [
          'en-US-female-1',
          'en-US-male-1',
          'en-GB-female-1',
          'en-GB-male-1',
          'es-ES-female-1',
          'fr-FR-female-1'
        ],
        default: 'en-US-female-1'
      }
    ]);

    this.credentials.cvoice = {
      apiKey: answers.apiKey,
      voice: answers.voice
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ CVoice.ai credentials configured successfully!'));
  }

  // Pollinations Setup
  async setupPollinationsConfig() {
    console.log(chalk.cyan('\n🖼️  Pollinations.ai Setup'));
    console.log(chalk.gray('Pollinations.ai is free and requires no API key'));
    
    const answers = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'enabled',
        message: 'Enable Pollinations.ai for free image generation?',
        default: true
      },
      {
        type: 'list',
        name: 'model',
        message: 'Select your preferred model:',
        choices: [
          'flux',
          'flux-realism',
          'any-dark',
          'sdxl-turbo'
        ],
        default: 'flux',
        when: answers => answers.enabled
      }
    ]);

    this.credentials.pollinations = {
      enabled: answers.enabled,
      model: answers.model || 'flux'
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ Pollinations.ai configured successfully!'));
  }

  // ElevenLabs TTS Setup
  async setupElevenLabsCredentials() {
    console.log(chalk.cyan('\n🎭 ElevenLabs TTS Setup'));
    console.log(chalk.gray('Get your API key from: https://elevenlabs.io/'));
    
    const answers = await inquirer.prompt([
      {
        type: 'password',
        name: 'apiKey',
        message: 'Enter your ElevenLabs API Key:',
        validate: input => input.length > 0 || 'API key is required'
      },
      {
        type: 'input',
        name: 'voiceId',
        message: 'Enter your preferred voice ID (or leave blank for default):',
        default: '21m00Tcm4TlvDq8ikWAM' // Rachel voice
      }
    ]);

    this.credentials.elevenLabs = {
      apiKey: answers.apiKey,
      voiceId: answers.voiceId || '21m00Tcm4TlvDq8ikWAM'
    };

    await this.saveCredentials();
    console.log(chalk.green('✅ ElevenLabs credentials configured successfully!'));
  }

  // Channel Configuration
  async setupChannelConfig() {
    console.log(chalk.cyan('\n📺 Channel Configuration'));
    
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'channelName',
        message: 'Enter your channel name:',
        validate: input => input.length > 0 || 'Channel name is required'
      },
      {
        type: 'input',
        name: 'channelDescription',
        message: 'Enter channel description:',
        default: 'Automated content channel'
      },
      {
        type: 'input',
        name: 'defaultCategory',
        message: 'Enter default video category ID (22 = People & Blogs):',
        default: '22'
      },
      {
        type: 'list',
        name: 'defaultPrivacy',
        message: 'Select default privacy setting:',
        choices: ['public', 'unlisted', 'private'],
        default: 'public'
      },
      {
        type: 'input',
        name: 'websiteUrl',
        message: 'Enter your website URL (optional):'
      },
      {
        type: 'input',
        name: 'businessEmail',
        message: 'Enter business email (optional):'
      }
    ]);

    this.credentials.channel = answers;
    
    // Set environment variables for the application
    process.env.CHANNEL_NAME = answers.channelName;
    process.env.DEFAULT_PRIVACY_STATUS = answers.defaultPrivacy;
    process.env.WEBSITE_URL = answers.websiteUrl;
    process.env.BUSINESS_EMAIL = answers.businessEmail;

    await this.saveCredentials();
    console.log(chalk.green('✅ Channel configuration saved successfully!'));
  }

  // Content Configuration
  async setupContentConfig() {
    console.log(chalk.cyan('\n📝 Content Configuration'));
    
    const answers = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'contentTypes',
        message: 'Select content types to generate:',
        choices: [
          { name: 'Tutorials', value: 'tutorial', checked: true },
          { name: 'Explainers', value: 'explainer', checked: true },
          { name: 'List Videos', value: 'list', checked: true },
          { name: 'Reviews', value: 'review', checked: false },
          { name: 'Stories', value: 'story', checked: false }
        ],
        validate: input => input.length > 0 || 'Select at least one content type'
      },
      {
        type: 'input',
        name: 'competitorChannels',
        message: 'Enter competitor channel IDs (comma-separated):',
        filter: input => input.split(',').map(id => id.trim()).filter(id => id)
      },
      {
        type: 'input',
        name: 'targetAudience',
        message: 'Describe your target audience:',
        default: 'General audience interested in educational content'
      },
      {
        type: 'list',
        name: 'postingFrequency',
        message: 'Select posting frequency:',
        choices: [
          { name: 'Daily', value: 'daily' },
          { name: 'Every other day', value: 'every-2-days' },
          { name: '3 times per week', value: '3-per-week' },
          { name: 'Weekly', value: 'weekly' }
        ],
        default: 'daily'
      },
      {
        type: 'input',
        name: 'preferredPostTime',
        message: 'Preferred posting time (24h format, e.g., 14:00):',
        default: '14:00'
      }
    ]);

    this.credentials.content = answers;
    
    // Set environment variables
    process.env.COMPETITOR_CHANNELS = answers.competitorChannels.join(',');
    process.env.DEFAULT_AUTHOR = answers.channelName || 'Content Creator';
    process.env.TARGET_AUDIENCE = answers.targetAudience;

    await this.saveCredentials();
    console.log(chalk.green('✅ Content configuration saved successfully!'));
  }

  // Validation methods
  async validateAll() {
    try {
      await this.loadCredentials();
      await this.loadTokens();
    } catch (error) {
      // Files might not exist yet
    }

    const requiredCredentials = ['youtube'];
    const optionalCredentials = ['openai', 'openrouter', 'nvidia', 'gemini', 'cvoice', 'azureSpeech', 'elevenLabs', 'pollinations'];
    
    let hasLLM = false;
    let hasTTS = false;
    let hasImage = false;
    
    // Check for at least one LLM provider
    for (const provider of ['openai', 'openrouter', 'nvidia', 'gemini']) {
      if (this.credentials[provider]) {
        hasLLM = true;
        break;
      }
    }
    
    // Check for at least one TTS provider
    for (const provider of ['cvoice', 'azureSpeech', 'elevenLabs', 'openai']) {
      if (this.credentials[provider]) {
        hasTTS = true;
        break;
      }
    }
    
    // Check for at least one image provider
    for (const provider of ['openai', 'pollinations']) {
      if (this.credentials[provider]) {
        hasImage = true;
        break;
      }
    }

    const missing = [];

    for (const service of requiredCredentials) {
      if (!this.credentials[service]) {
        missing.push(service);
      }
    }

    if (missing.length > 0) {
      console.log(chalk.yellow(`\n⚠️  Missing required credentials for: ${missing.join(', ')}`));
      return false;
    }

    // YouTube tokens validation
    if (!this.tokens.youtube) {
      console.log(chalk.yellow('\n⚠️  YouTube authentication required'));
      return false;
    }

    // Show warnings for missing optional services
    if (!hasLLM) {
      console.log(chalk.yellow('\n⚠️  No LLM provider configured - content generation will be limited'));
    }
    
    if (!hasTTS) {
      console.log(chalk.yellow('\n⚠️  No TTS provider configured - audio generation will be simulated'));
    }
    
    if (!hasImage) {
      console.log(chalk.yellow('\n⚠️  No image provider configured - thumbnail generation will be simulated'));
    }

    return true;
  }

  async testConnections() {
    console.log(chalk.cyan('\n🔍 Testing API connections...'));
    
    const results = {
      youtube: false,
      openai: false,
      openrouter: false,
      nvidia: false,
      gemini: false,
      cvoice: false,
      azureSpeech: false,
      elevenLabs: false,
      pollinations: false
    };

    // Test YouTube API
    try {
      const youtube = this.getYouTubeClient();
      await youtube.channels.list({
        part: 'snippet',
        mine: true
      });
      results.youtube = true;
      console.log(chalk.green('✅ YouTube API connection successful'));
    } catch (error) {
      console.log(chalk.red('❌ YouTube API connection failed'));
      this.logger.error('YouTube API test failed:', error);
    }

    // Test OpenAI API
    if (this.credentials.openai) {
      try {
        const { Configuration, OpenAIApi } = require('openai');
        const configuration = new Configuration({
          apiKey: this.credentials.openai.apiKey,
        });
        const openai = new OpenAIApi(configuration);
        
        await openai.listModels();
        results.openai = true;
        console.log(chalk.green('✅ OpenAI API connection successful'));
      } catch (error) {
        console.log(chalk.red('❌ OpenAI API connection failed'));
        this.logger.error('OpenAI API test failed:', error);
      }
    }

    // Test OpenRouter API
    if (this.credentials.openrouter) {
      try {
        const response = await axios.post('https://openrouter.ai/api/v1/auth/key', {}, {
          headers: { 'Authorization': `Bearer ${this.credentials.openrouter.apiKey}` }
        });
        if (response.data) {
          results.openrouter = true;
          console.log(chalk.green('✅ OpenRouter API connection successful'));
        }
      } catch (error) {
        console.log(chalk.red('❌ OpenRouter API connection failed'));
        this.logger.error('OpenRouter API test failed:', error);
      }
    }

    // Test NVIDIA API
    if (this.credentials.nvidia) {
      try {
        const response = await axios.get('https://integrate.api.nvidia.com/v1/models', {
          headers: { 'Authorization': `Bearer ${this.credentials.nvidia.apiKey}` }
        });
        if (response.data) {
          results.nvidia = true;
          console.log(chalk.green('✅ NVIDIA API connection successful'));
        }
      } catch (error) {
        console.log(chalk.red('❌ NVIDIA API connection failed'));
        this.logger.error('NVIDIA API test failed:', error);
      }
    }

    // Test CVoice API
    if (this.credentials.cvoice) {
      try {
        // CVoice API test - check if API key is valid
        const response = await axios.get('https://cvoice.ai/api/v1/voices', {
          headers: { 'Authorization': `Bearer ${this.credentials.cvoice.apiKey}` }
        });
        if (response.data) {
          results.cvoice = true;
          console.log(chalk.green('✅ CVoice.ai API connection successful'));
        }
      } catch (error) {
        console.log(chalk.red('❌ CVoice.ai API connection failed'));
        this.logger.error('CVoice API test failed:', error);
      }
    }

    // Test Pollinations (no API key needed)
    if (this.credentials.pollinations && this.credentials.pollinations.enabled) {
      try {
        const response = await axios.get('https://pollinations.ai/models');
        if (response.data) {
          results.pollinations = true;
          console.log(chalk.green('✅ Pollinations.ai connection successful'));
        }
      } catch (error) {
        console.log(chalk.red('❌ Pollinations.ai connection failed'));
        this.logger.error('Pollinations API test failed:', error);
      }
    }

    return results;
  }

  // Setup wizard
  async runSetupWizard() {
    console.log(chalk.cyan.bold('\n🚀 YouTube Automation Agent Setup Wizard'));
    console.log(chalk.gray('Let\'s configure your credentials and settings...\n'));

    const setupSteps = [
      { name: '🎬 YouTube API', action: () => this.setupYouTubeCredentials() },
      { name: '🤖 AI Service (LLM)', action: () => this.setupAIService() },
      { name: '🎙️  Text-to-Speech Service', action: () => this.setupTTSService() },
      { name: '🖼️  Image Generation Service', action: () => this.setupImageService() },
      { name: '📺 Channel Configuration', action: () => this.setupChannelConfig() },
      { name: '📝 Content Configuration', action: () => this.setupContentConfig() }
    ];

    for (const step of setupSteps) {
      console.log(chalk.cyan(`\n${step.name}`));
      await step.action();
    }

    console.log(chalk.green.bold('\n🎉 Setup completed successfully!'));
    console.log(chalk.cyan('You can now run: npm start'));
    
    // Test connections
    await this.testConnections();
  }

  async setupAIService() {
    const { service } = await inquirer.prompt([
      {
        type: 'list',
        name: 'service',
        message: 'Select your preferred AI service:',
        choices: [
          { name: 'OpenAI (GPT-4/GPT-3.5)', value: 'openai' },
          { name: 'OpenRouter (Multiple providers)', value: 'openrouter' },
          { name: 'NVIDIA AI Models', value: 'nvidia' },
          { name: 'Google Gemini', value: 'gemini' },
          { name: 'Multiple (with fallback)', value: 'multiple' }
        ]
      }
    ]);

    if (service === 'openai' || service === 'multiple') {
      await this.setupOpenAICredentials();
    }
    
    if (service === 'openrouter' || service === 'multiple') {
      await this.setupOpenRouterCredentials();
    }
    
    if (service === 'nvidia' || service === 'multiple') {
      await this.setupNvidiaCredentials();
    }
    
    if (service === 'gemini' || service === 'multiple') {
      await this.setupGeminiCredentials();
    }
  }

  async setupImageService() {
    const { service } = await inquirer.prompt([
      {
        type: 'list',
        name: 'service',
        message: 'Select your preferred Image Generation service:',
        choices: [
          { name: 'Pollinations.ai (Free)', value: 'pollinations' },
          { name: 'OpenAI DALL-E', value: 'openai' },
          { name: 'Multiple (with fallback)', value: 'multiple' }
        ]
      }
    ]);

    if (service === 'pollinations' || service === 'multiple') {
      await this.setupPollinationsConfig();
    }
    
    if (service === 'openai' || service === 'multiple') {
      // OpenAI DALL-E is configured with the main OpenAI setup
      if (!this.credentials.openai) {
        console.log(chalk.yellow('⚠️  OpenAI not configured yet. DALL-E will use your OpenAI API key.'));
      } else {
        console.log(chalk.gray('OpenAI DALL-E will use your existing OpenAI API key'));
      }
    }
  }
}

// CLI interface for credential setup
if (require.main === module) {
  const credentialManager = new CredentialManager();
  
  const args = process.argv.slice(2);
  if (args.includes('setup')) {
    credentialManager.runSetupWizard().catch(console.error);
  } else {
    console.log('Usage: node credential-manager.js setup');
  }
}

module.exports = { CredentialManager };