import OpenAI from 'openai';
import { config } from '../../config/index.js';
import { logger } from '../../middlewares/logger.js';

const openai = new OpenAI({
  apiKey: config.ai.apiKey,
  baseURL: config.ai.baseUrl,
});

export { openai };

export interface ChatUsage {
  model: string;
  content: string;
  promptTokens: number;
  completionTokens: number;
}

export async function chatCompletion(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  },
): Promise<ChatUsage> {
  try {
    const model = options?.model ?? config.ai.model;
    const response = await openai.chat.completions.create({
      model,
      messages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? config.ai.maxTokens,
    });

    const content = response.choices[0]?.message?.content ?? '';
    const promptTokens = response.usage?.prompt_tokens ?? estimateTokens(messages.map((m) => String(m.content)).join(''));
    const completionTokens = response.usage?.completion_tokens ?? estimateTokens(content);

    return { model, content, promptTokens, completionTokens };
  } catch (error) {
    logger.error('AI chat completion failed:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function* streamChat(
  messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  },
): AsyncGenerator<string, void, unknown> {
  let model = options?.model ?? config.ai.model;
  try {
    model = options?.model ?? config.ai.model;
    logger.info(`Starting stream chat with model: ${model}`);
    logger.info(`API Base URL: ${config.ai.baseUrl}`);
    logger.info(`API Key length: ${config.ai.apiKey.length} characters`);
    logger.info(`Message count: ${messages.length}`);
    
    const stream = await openai.chat.completions.create({
      model,
      messages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? config.ai.maxTokens,
      stream: true,
      stream_options: { include_usage: true },
    });

    let chunkCount = 0;
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        chunkCount++;
        yield content;
      }
    }
    logger.info(`Stream chat completed, yielded ${chunkCount} chunks`);
  } catch (error) {
    if (error instanceof Error) {
      logger.error(`AI stream error: ${error.name} - ${error.message}`);
      
      if ('status' in (error as any)) {
        const status = (error as any).status;
        logger.error(`HTTP Status: ${status}`);
        
        if (status === 403) {
          logger.error('403 Forbidden - Possible causes:');
          logger.error('1. API Key is invalid or expired');
          logger.error('2. Account balance is insufficient');
          logger.error('3. API Key lacks required permissions');
          logger.error('4. Rate limit exceeded');
          logger.error(`Current API Base URL: ${config.ai.baseUrl}`);
          logger.error(`Current Model: ${options?.model ?? config.ai.model}`);
        } else if (status === 401) {
          logger.error('401 Unauthorized - API Key is incorrect');
        } else if (status === 429) {
          logger.error('429 Too Many Requests - Rate limit exceeded');
        }
      }
    }
    throw error;
  }
}

export async function generateEmbedding(text: string, model?: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: model ?? config.ai.embeddingModel,
    input: text,
  });

  return response.data[0]?.embedding ?? [];
}

export async function generateEmbeddings(texts: string[], model?: string): Promise<number[][]> {
  const response = await openai.embeddings.create({
    model: model ?? config.ai.embeddingModel,
    input: texts,
  });

  return response.data.map((d) => d.embedding);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dotProduct += (a[i] ?? 0) * (b[i] ?? 0);
    normA += (a[i] ?? 0) * (a[i] ?? 0);
    normB += (b[i] ?? 0) * (b[i] ?? 0);
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length * 0.75);
}

export function calculateCost(
  model: string,
  promptTokens: number,
  completionTokens: number,
): number {
  const pricing: Record<string, { input: number; output: number }> = {
    'gpt-4o': { input: 5 / 1_000_000, output: 15 / 1_000_000 },
    'gpt-4o-mini': { input: 0.15 / 1_000_000, output: 0.6 / 1_000_000 },
    'gpt-4-turbo': { input: 10 / 1_000_000, output: 30 / 1_000_000 },
    'glm-4-flash': { input: 0.1 / 1_000_000, output: 0.1 / 1_000_000 },
    'glm-4-plus': { input: 10 / 1_000_000, output: 10 / 1_000_000 },
    'glm-4': { input: 15 / 1_000_000, output: 15 / 1_000_000 },
  };

  const price = pricing[model] ?? { input: 5 / 1_000_000, output: 15 / 1_000_000 };
  return promptTokens * price.input + completionTokens * price.output;
}
