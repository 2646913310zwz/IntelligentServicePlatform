import { semanticSearch } from './embeddingService.js';
import { chatCompletion, streamChat } from './aiService.js';
import type OpenAI from 'openai';

function buildRAGPrompt(query: string, context: string): string {
  return `你是一个专业的知识助手。请根据以下参考信息回答用户的问题。如果参考信息不足以回答问题，请如实说明。

参考信息：
${context}

用户问题：${query}

请基于参考信息给出准确、简洁的回答，并尽可能标注信息来源。`;
}

function buildMessages(
  query: string,
  context: string,
  history?: OpenAI.Chat.Completions.ChatCompletionMessageParam[],
): OpenAI.Chat.Completions.ChatCompletionMessageParam[] {
  const systemMsg: OpenAI.Chat.Completions.ChatCompletionMessageParam = {
    role: 'system',
    content: '你是一个专业的企业知识助手，能够基于提供的参考信息给出准确、有依据的回答。',
  };

  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [systemMsg];

  if (history?.length) {
    messages.push(...history.slice(-10));
  }

  messages.push({ role: 'user', content: buildRAGPrompt(query, context) });

  return messages;
}

export async function ragQuery(
  query: string,
  knowledgeBaseIds: string[],
  options?: {
    topK?: number;
    history?: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
    model?: string;
  },
): Promise<{ answer: string; sources: { content: string; score: number }[] }> {
  const topK = options?.topK ?? 5;
  const allChunks: { content: string; score: number }[] = [];

  for (const kbId of knowledgeBaseIds) {
    const results = await semanticSearch(query, kbId, topK);
    for (const r of results) {
      allChunks.push({ content: r.chunk.content, score: r.score });
    }
  }

  const sorted = allChunks.sort((a, b) => b.score - a.score).slice(0, topK);
  const context = sorted.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n');

  const messages = buildMessages(query, context, options?.history);
  const answer = await chatCompletion(messages, { model: options?.model });

  return { answer, sources: sorted };
}

export async function* ragStreamQuery(
  query: string,
  knowledgeBaseIds: string[],
  options?: {
    topK?: number;
    history?: OpenAI.Chat.Completions.ChatCompletionMessageParam[];
    model?: string;
  },
): AsyncGenerator<{ type: 'sources' | 'chunk'; content: unknown }, void, unknown> {
  const topK = options?.topK ?? 5;
  const allChunks: { content: string; score: number }[] = [];

  for (const kbId of knowledgeBaseIds) {
    const results = await semanticSearch(query, kbId, topK);
    for (const r of results) {
      allChunks.push({ content: r.chunk.content, score: r.score });
    }
  }

  const sorted = allChunks.sort((a, b) => b.score - a.score).slice(0, topK);
  const context = sorted.map((c, i) => `[${i + 1}] ${c.content}`).join('\n\n');

  yield { type: 'sources', content: sorted };

  const messages = buildMessages(query, context, options?.history);

  for await (const chunk of streamChat(messages, { model: options?.model })) {
    yield { type: 'chunk', content: chunk };
  }
}
