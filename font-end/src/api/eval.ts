import api from './client';
import type { ApiResponse, EvaluationRun, HumanFeedback, PaginatedResponse } from '../types';

export async function getEvaluationRuns(page = 1, pageSize = 20): Promise<PaginatedResponse<EvaluationRun>> {
  const res = await api.get<ApiResponse<PaginatedResponse<EvaluationRun>>>('/eval/runs', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createEvaluationRun(data: { name: string; eval_type: string; config?: Record<string, unknown> }): Promise<EvaluationRun> {
  const res = await api.post<ApiResponse<EvaluationRun>>('/eval/runs', data);
  return res.data.data!;
}

export async function getFeedback(page = 1, pageSize = 100): Promise<PaginatedResponse<HumanFeedback>> {
  const res = await api.get<ApiResponse<PaginatedResponse<HumanFeedback>>>('/eval/feedback', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function addFeedback(data: { message_id: string; session_id: string; rating: number; feedback_type: string; comment?: string }): Promise<void> {
  await api.post<ApiResponse<void>>('/eval/feedback', data);
}

export async function deleteEvaluationRun(id: string): Promise<void> {
  await api.delete(`/eval/runs/${id}`);
}
