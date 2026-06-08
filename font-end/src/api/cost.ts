import api from './client';
import type { ApiResponse, CostLog, CostSummary, UserQuota, PaginatedResponse } from '../types';

export async function getCostLogs(page = 1, pageSize = 20): Promise<PaginatedResponse<CostLog>> {
  const res = await api.get<ApiResponse<PaginatedResponse<CostLog>>>('/cost/logs', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function getCostSummary(): Promise<CostSummary> {
  const res = await api.get<ApiResponse<CostSummary>>('/cost/summary');
  return res.data.data!;
}

export async function getUserQuota(): Promise<UserQuota> {
  const res = await api.get<ApiResponse<UserQuota>>('/cost/quota');
  return res.data.data!;
}
