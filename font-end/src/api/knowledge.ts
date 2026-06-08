import api from './client';
import { API_BASE } from '../constants/api';
import type { ApiResponse, KnowledgeBase, Document, PaginatedResponse } from '../types';

export async function getKnowledgeBases(page = 1, pageSize = 20): Promise<PaginatedResponse<KnowledgeBase>> {
  const res = await api.get<ApiResponse<PaginatedResponse<KnowledgeBase>>>('/knowledge', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createKnowledgeBase(data: {
  name: string;
  description?: string;
  chunk_size?: number;
  chunk_overlap?: number;
}): Promise<KnowledgeBase> {
  const res = await api.post<ApiResponse<KnowledgeBase>>('/knowledge', data);
  return res.data.data!;
}

export async function updateKnowledgeBase(id: string, data: Partial<KnowledgeBase>): Promise<KnowledgeBase> {
  const res = await api.put<ApiResponse<KnowledgeBase>>(`/knowledge/${id}`, data);
  return res.data.data!;
}

export async function deleteKnowledgeBase(id: string): Promise<void> {
  await api.delete(`/knowledge/${id}`);
}

export async function uploadDocument(knowledgeBaseId: string, file: File): Promise<Document> {
  const formData = new FormData();
  formData.append('file', file);
  const token = localStorage.getItem('token');
  const res = await fetch(`${API_BASE}/knowledge/${knowledgeBaseId}/documents`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
  const json = await res.json() as ApiResponse<Document>;
  return json.data!;
}

export async function askKnowledgeBase(
  id: string,
  question: string,
  topK = 5,
): Promise<{ answer: string; sources: { content: string; score: number }[] }> {
  const res = await api.post<ApiResponse<{ answer: string; sources: { content: string; score: number }[] }>>(`/knowledge/${id}/ask`, {
    question,
    top_k: topK,
  });
  return res.data.data!;
}

export function askKnowledgeBaseStream(
  id: string,
  question: string,
  topK = 5,
  onChunk: (text: string) => void,
  onSources: (sources: unknown[]) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = localStorage.getItem('token');

  fetch(`${API_BASE}/knowledge/${id}/ask`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ question, top_k: topK, stream: true }),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) throw new Error('请求失败');
      const reader = response.body?.getReader();
      if (!reader) throw new Error('无法读取响应流');
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const text = decoder.decode(value, { stream: true });
        const lines = text.split('\n').filter((l) => l.startsWith('data: '));
        for (const line of lines) {
          const data = line.slice(6);
          if (data === '[DONE]') { onDone(); return; }
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'sources') onSources(parsed.content as unknown[]);
            if (parsed.type === 'chunk') onChunk(parsed.content as string);
          } catch { /* skip */ }
        }
      }
      onDone();
    })
    .catch((err) => {
      if (err.name !== 'AbortError') onError(err instanceof Error ? err.message : '连接错误');
    });

  return controller;
}
