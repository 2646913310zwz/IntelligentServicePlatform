import api from './client';
import type { ApiResponse, Workflow, WorkflowExecution, PaginatedResponse, DashboardStats, AgentTemplate, WorkflowTemplate } from '../types';

export async function getWorkflows(page = 1, pageSize = 20): Promise<PaginatedResponse<Workflow>> {
  const res = await api.get<ApiResponse<PaginatedResponse<Workflow>>>('/workflow', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function createWorkflow(data: Record<string, unknown>): Promise<Workflow> {
  const res = await api.post<ApiResponse<Workflow>>('/workflow', data);
  return res.data.data!;
}

export async function updateWorkflow(id: string, data: Record<string, unknown>): Promise<Workflow> {
  const res = await api.put<ApiResponse<Workflow>>(`/workflow/${id}`, data);
  return res.data.data!;
}

export async function deleteWorkflow(id: string): Promise<void> {
  await api.delete(`/workflow/${id}`);
}

export async function executeWorkflow(id: string, input: Record<string, unknown>): Promise<WorkflowExecution> {
  const res = await api.post<ApiResponse<WorkflowExecution>>(`/workflow/${id}/execute`, { input });
  return res.data.data!;
}

export async function getWorkflowExecutions(id: string, page = 1, pageSize = 20): Promise<PaginatedResponse<WorkflowExecution>> {
  const res = await api.get<ApiResponse<PaginatedResponse<WorkflowExecution>>>(`/workflow/${id}/executions`, { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function getDashboard(): Promise<DashboardStats> {
  const res = await api.get<ApiResponse<DashboardStats>>('/analytics/dashboard');
  return res.data.data!;
}

export async function getDailyUsage(): Promise<{ date: string; tokens: number; cost: number }[]> {
  const res = await api.get<ApiResponse<{ date: string; tokens: number; cost: number }[]>>('/analytics/daily-usage');
  return res.data.data!;
}

export async function getAgentTemplates(page = 1, pageSize = 20): Promise<PaginatedResponse<AgentTemplate>> {
  const res = await api.get<ApiResponse<PaginatedResponse<AgentTemplate>>>('/marketplace/agents', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function getWorkflowTemplates(page = 1, pageSize = 20): Promise<PaginatedResponse<WorkflowTemplate>> {
  const res = await api.get<ApiResponse<PaginatedResponse<WorkflowTemplate>>>('/marketplace/workflows', { params: { page, page_size: pageSize } });
  return res.data.data!;
}

export async function installTemplate(templateId: string, templateType: 'agent' | 'workflow'): Promise<{ id: string }> {
  const res = await api.post<ApiResponse<{ id: string }>>('/marketplace/install', { template_id: templateId, template_type: templateType });
  return res.data.data!;
}
