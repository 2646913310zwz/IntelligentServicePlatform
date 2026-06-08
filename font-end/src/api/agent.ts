import api from './client';
import { API_BASE } from '../constants/api';
import type { ApiResponse, Agent, PaginatedResponse } from '../types';

export async function getAgents(page = 1, pageSize = 20): Promise<PaginatedResponse<Agent>> {
  const res = await api.get<ApiResponse<PaginatedResponse<Agent>>>('/agent', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createAgent(data: Record<string, unknown>): Promise<Agent> {
  const res = await api.post<ApiResponse<Agent>>('/agent', data);
  return res.data.data!;
}

export async function updateAgent(id: string, data: Record<string, unknown>): Promise<Agent> {
  const res = await api.put<ApiResponse<Agent>>(`/agent/${id}`, data);
  return res.data.data!;
}

export async function deleteAgent(id: string): Promise<void> {
  await api.delete(`/agent/${id}`);
}

export async function executeAgent(id: string, query: string): Promise<{ finalAnswer: string | null; steps: number }> {
  const res = await api.post<ApiResponse<{ finalAnswer: string | null; steps: number }>>(`/agent/${id}/execute`, { query });
  return res.data.data!;
}

export function executeAgentStream(
  id: string,
  query: string,
  onEvent: (event: { type: string; content: unknown }) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = localStorage.getItem('token');

  fetch(`${API_BASE}/agent/${id}/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query, stream: true }),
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
          try { onEvent(JSON.parse(data)); } catch { /* skip */ }
        }
      }
      onDone();
    })
    .catch((err) => {
      if (err.name !== 'AbortError') onError(err instanceof Error ? err.message : '连接错误');
    });

  return controller;
}
