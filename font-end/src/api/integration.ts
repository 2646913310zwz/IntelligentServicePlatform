import api from './client';
import type { ApiResponse, Integration } from '../types';

export async function getIntegrations(): Promise<Integration[]> {
  const res = await api.get<ApiResponse<Integration[]>>('/integration');
  return res.data.data!;
}

export async function createIntegration(data: { name: string; integration_type: string; config?: Record<string, unknown> }): Promise<Integration> {
  const res = await api.post<ApiResponse<Integration>>('/integration', data);
  return res.data.data!;
}

export async function updateIntegration(id: string, data: { name?: string; config?: Record<string, unknown>; enabled?: boolean }): Promise<Integration> {
  const res = await api.put<ApiResponse<Integration>>(`/integration/${id}`, data);
  return res.data.data!;
}

export async function deleteIntegration(id: string): Promise<void> {
  await api.delete(`/integration/${id}`);
}

export async function testIntegration(id: string): Promise<{ success: boolean; message: string }> {
  const res = await api.post<ApiResponse<{ success: boolean; message: string }>>(`/integration/${id}/test`);
  return res.data.data!;
}
