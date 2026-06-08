import api from './client';
import type { ApiResponse, Tool, PaginatedResponse } from '../types';

export async function getTools(page = 1, pageSize = 20): Promise<PaginatedResponse<Tool>> {
  const res = await api.get<ApiResponse<PaginatedResponse<Tool>>>('/tools', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createTool(data: Record<string, unknown>): Promise<Tool> {
  const res = await api.post<ApiResponse<Tool>>('/tools', data);
  return res.data.data!;
}

export async function updateTool(id: string, data: Record<string, unknown>): Promise<Tool> {
  const res = await api.put<ApiResponse<Tool>>(`/tools/${id}`, data);
  return res.data.data!;
}

export async function deleteTool(id: string): Promise<void> {
  await api.delete(`/tools/${id}`);
}

export async function executeTool(id: string, params: Record<string, unknown>): Promise<unknown> {
  const res = await api.post<ApiResponse<unknown>>(`/tools/${id}/execute`, { params });
  return res.data.data;
}
