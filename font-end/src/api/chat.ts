import api from './client';
import { API_BASE } from '../constants/api';
import type { ApiResponse, ChatSession, Message, PaginatedResponse } from '../types';

export async function getSessions(page = 1, pageSize = 20): Promise<{ data: ChatSession[]; pagination: PaginatedResponse<ChatSession>['pagination'] }> {
  const res = await api.get<ApiResponse<PaginatedResponse<ChatSession>>>('/chat', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createSession(data: { title?: string; agent_id?: string; workflow_id?: string }): Promise<ChatSession> {
  const res = await api.post<ApiResponse<ChatSession>>('/chat', data);
  return res.data.data!;
}

export async function getSession(id: string): Promise<ChatSession> {
  const res = await api.get<ApiResponse<ChatSession>>(`/chat/${id}`);
  return res.data.data!;
}

export async function deleteSession(id: string): Promise<void> {
  await api.delete(`/chat/${id}`);
}

export async function getMessages(sessionId: string, page = 1, pageSize = 50): Promise<{ data: Message[]; pagination: PaginatedResponse<Message>['pagination'] }> {
  const res = await api.get<ApiResponse<PaginatedResponse<Message>>>(`/chat/${sessionId}/messages`, { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function updateSession(id: string, data: { title?: string }): Promise<ChatSession> {
  const res = await api.put<ApiResponse<ChatSession>>(`/chat/${id}`, data);
  return res.data.data!;
}

export function sendMessageStream(
  sessionId: string,
  content: string,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
): AbortController {
  const controller = new AbortController();
  const token = localStorage.getItem('token');
  let doneCalled = false;

  fetch(`${API_BASE}/chat/${sessionId}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ content, stream: true }),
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
          if (data === '[DONE]') {
            if (!doneCalled) {
              doneCalled = true;
              onDone();
            }
            return;
          }
          try {
            const parsed = JSON.parse(data);
            if (parsed.type === 'chunk') {
              onChunk(parsed.content as string);
            }
          } catch { /* skip parse errors */ }
        }
      }
      if (!doneCalled) {
        doneCalled = true;
        onDone();
      }
    })
    .catch((err) => {
      if (err.name !== 'AbortError' && !doneCalled) {
        doneCalled = true;
        onError(err instanceof Error ? err.message : '连接错误');
      }
    });

  return controller;
}

export async function deleteMessages(sessionId: string, messageId: string): Promise<void> {
  await api.delete(`/chat/${sessionId}/messages/${messageId}`);
}
