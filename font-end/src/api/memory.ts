import api from './client';
import type { ApiResponse, UserMemory, PaginatedResponse } from '../types';

export async function getMemories(page = 1, pageSize = 20): Promise<PaginatedResponse<UserMemory>> {
  const res = await api.get<ApiResponse<PaginatedResponse<UserMemory>>>('/memory', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createMemory(data: { memory_type: string; content: string; importance?: number; metadata?: Record<string, unknown> }): Promise<UserMemory> {
  const res = await api.post<ApiResponse<UserMemory>>('/memory', data);
  return res.data.data!;
}

export async function deleteMemory(id: string): Promise<void> {
  await api.delete(`/memory/${id}`);
}

export async function updateMemory(id: string, data: Record<string, unknown>): Promise<UserMemory> {
  const res = await api.put<ApiResponse<UserMemory>>(`/memory/${id}`, data);
  return res.data.data!;
}

export async function searchMemories(query: string, topK = 10): Promise<UserMemory[]> {
  const res = await api.post<ApiResponse<UserMemory[]>>('/memory/search', { query, top_k: topK });
  return res.data.data!;
}
