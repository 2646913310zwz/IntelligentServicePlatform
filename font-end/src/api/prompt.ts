import api from './client';
import type { ApiResponse, PromptTemplate, PaginatedResponse } from '../types';

export async function getPromptTemplates(page = 1, pageSize = 20): Promise<PaginatedResponse<PromptTemplate>> {
  const res = await api.get<ApiResponse<PaginatedResponse<PromptTemplate>>>('/prompt', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createPromptTemplate(data: { name: string; content: string; variables?: string[] }): Promise<PromptTemplate> {
  const res = await api.post<ApiResponse<PromptTemplate>>('/prompt', data);
  return res.data.data!;
}

export async function updatePromptTemplate(id: string, data: { name?: string; content?: string; variables?: string[]; is_published?: boolean }): Promise<PromptTemplate> {
  const res = await api.put<ApiResponse<PromptTemplate>>(`/prompt/${id}`, data);
  return res.data.data!;
}

export async function deletePromptTemplate(id: string): Promise<void> {
  await api.delete(`/prompt/${id}`);
}
