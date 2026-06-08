import type { WorkflowNode } from '../types';

export const WORKFLOW_NODE_TYPES: { type: WorkflowNode['type']; label: string; color: string; icon: string }[] = [
  { type: 'input', label: '输入', color: '#22c55e', icon: '📥' },
  { type: 'llm', label: 'LLM', color: '#6366f1', icon: '🤖' },
  { type: 'retriever', label: '检索', color: '#f59e0b', icon: '🔍' },
  { type: 'tool', label: '工具', color: '#06b6d4', icon: '🔧' },
  { type: 'condition', label: '条件', color: '#ef4444', icon: '⚖️' },
  { type: 'output', label: '输出', color: '#8b5cf6', icon: '📤' },
];
