import api from './client';
import type { ApiResponse, SafetyRule } from '../types';

export async function getSafetyRules(): Promise<SafetyRule[]> {
  const res = await api.get<ApiResponse<SafetyRule[]>>('/safety/rules');
  return res.data.data!;
}

export async function createSafetyRule(data: { rule_type: string; pattern?: string; action: string; enabled?: boolean }): Promise<SafetyRule> {
  const res = await api.post<ApiResponse<SafetyRule>>('/safety/rules', data);
  return res.data.data!;
}

export async function updateSafetyRule(id: string, data: { pattern?: string; action?: string; enabled?: boolean }): Promise<SafetyRule> {
  const res = await api.put<ApiResponse<SafetyRule>>(`/safety/rules/${id}`, data);
  return res.data.data!;
}

export async function deleteSafetyRule(id: string): Promise<void> {
  await api.delete(`/safety/rules/${id}`);
}

export async function checkContent(content: string, ruleTypes?: string[]): Promise<{ safe: boolean; violations: { rule_type: string; action: string; matched?: string }[] }> {
  const res = await api.post<ApiResponse<{ safe: boolean; violations: { rule_type: string; action: string; matched?: string }[] }>>('/safety/check', { content, rule_types: ruleTypes });
  return res.data.data!;
}
