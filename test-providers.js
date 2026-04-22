const { LLMService } = require('./utils/llm-service');
const { AIVideoGenerator } = require('./utils/ai-video-generator');

// Test configuration with placeholder keys
const testCredentials = {
  openai: { apiKey: process.env.OPENAI_API_KEY },
  openrouter: { apiKey: process.env.OPENROUTER_API_KEY },
  nvidia: { apiKey: process.env.NVIDIA_API_KEY },
  gemini: { apiKey: process.env.GEMINI_API_KEY },
  cvoice: { apiKey: process.env.CVOICE_API_KEY },
  pollinations: { enabled: true, model: 'flux' }
};

async function testProviders() {
  console.log('🧪 Testing new AI providers...\n');

  // Test LLM Service
  console.log('🤖 Testing LLM Service...');
  const llm = new LLMService(testCredentials);
  const providers = llm.getAvailableProviders();
  console.log(`Available providers: ${providers.join(', ')}`);

  if (providers.length > 0) {
    try {
      const response = await llm.generateText('Say hello in a creative way', { maxTokens: 50 });
      console.log(`✅ LLM Response: ${response}`);
    } catch (error) {
      console.log(`❌ LLM Test failed: ${error.message}`);
    }
  } else {
    console.log('⚠️  No LLM providers configured');
  }

  // Test AI Video Generator
  console.log('\n🎬 Testing AI Video Generator...');
  const aiGen = new AIVideoGenerator(testCredentials);

  // Test Pollinations
  if (testCredentials.pollinations.enabled) {
    console.log('🖼️  Testing Pollinations.ai...');
    try {
      const images = await aiGen.generatePollinationsImages('A beautiful sunset', 'ethereal', 1);
      console.log(`✅ Pollinations generated: ${images.length} images`);
    } catch (error) {
      console.log(`❌ Pollinations test failed: ${error.message}`);
    }
  }

  // Test CVoice
  if (testCredentials.cvoice.apiKey) {
    console.log('🎙️  Testing CVoice.ai...');
    try {
      const audioPath = await aiGen.generateCVoiceTTS('Hello world', './test-audio.mp3');
      console.log(`✅ CVoice generated audio: ${audioPath}`);
    } catch (error) {
      console.log(`❌ CVoice test failed: ${error.message}`);
    }
  }

  console.log('\n✨ Provider testing complete!');
}

// Run tests
testProviders().catch(console.error);