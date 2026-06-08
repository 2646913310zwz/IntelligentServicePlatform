export interface User {
  id: string;
  organization_id: string;
  username: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  role: 'super_admin' | 'admin' | 'editor' | 'viewer';
  auths?: string[];
  status: 'active' | 'inactive' | 'banned';
  created_at: string;
  updated_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  organization_id: string;
  title: string;
  agent_id?: string;
  workflow_id?: string;
  status: 'active' | 'archived';
  message_count: number;
  total_tokens: number;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  tool_calls?: ToolCall[];
  tokens?: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result?: unknown;
}

export interface KnowledgeBase {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  embedding_model: string;
  chunk_size: number;
  chunk_overlap: number;
  document_count: number;
  status: 'processing' | 'ready' | 'error';
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  knowledge_base_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  status: 'uploading' | 'processing' | 'completed' | 'error';
  chunk_count: number;
  created_at: string;
}

export interface Tool {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description?: string;
  tool_type: 'sql_query' | 'http_api' | 'email' | 'ticket' | 'custom';
  config: Record<string, unknown>;
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Agent {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  system_prompt: string;
  model: string;
  temperature: number;
  max_tokens: number;
  max_iterations: number;
  tools: string[];
  knowledge_bases: string[];
  memory_enabled: boolean;
  safety_enabled: boolean;
  status: 'draft' | 'active' | 'archived';
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkflowGraph {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface WorkflowNode {
  id: string;
  type: 'input' | 'llm' | 'retriever' | 'tool' | 'condition' | 'output';
  label: string;
  config: Record<string, unknown>;
  position: { x: number; y: number };
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  condition?: string;
  label?: string;
}

export interface Workflow {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  graph: WorkflowGraph;
  status: 'draft' | 'active' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface WorkflowExecution {
  id: string;
  workflow_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  node_results: NodeResult[];
  total_tokens: number;
  total_cost: number;
  duration_ms: number;
  error_message?: string;
  created_at: string;
}

export interface NodeResult {
  node_id: string;
  node_type: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  tokens?: number;
  duration_ms: number;
  status: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: { code: string; detail: string };
}

export interface DashboardStats {
  total_sessions: number;
  total_messages: number;
  total_agents: number;
  total_workflows: number;
  total_knowledge_bases: number;
  tokens_30d: number;
  cost_30d: number;
}

export interface AgentTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  system_prompt: string;
  model: string;
  install_count: number;
  rating: number;
}

export interface WorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  graph: WorkflowGraph;
  install_count: number;
  rating: number;
}

export interface PromptTemplate {
  id: string;
  organization_id: string;
  name: string;
  version: string;
  content: string;
  variables: string[];
  created_at: string;
  updated_at: string;
}

export interface Integration {
  id: string;
  organization_id: string;
  name: string;
  integration_type: 'database' | 'api' | 'third_party';
  config: Record<string, unknown>;
  enabled: boolean;
  created_at: string;
}

export interface SafetyRule {
  id: string;
  rule_type: string;
  pattern?: string;
  action: 'block' | 'warn' | 'log' | 'mask';
  enabled: boolean;
}

export interface CostLog {
  id: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost: number;
  resource_type: string;
  created_at: string;
}

export interface CostSummary {
  total_tokens: number;
  total_cost: number;
  chat_count: number;
  agent_count: number;
  workflow_count: number;
}

export interface UserQuota {
  id: string;
  user_id: string;
  organization_id: string;
  daily_limit: number;
  monthly_limit: number;
  daily_used: number;
  monthly_used: number;
  last_reset_at: string;
}

export interface UserMemory {
  id: string;
  user_id: string;
  organization_id: string;
  memory_type: string;
  content: string;
  importance: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface EvaluationRun {
  id: string;
  organization_id: string;
  name: string;
  eval_type: string;
  config: Record<string, unknown>;
  status: string;
  score?: number;
  duration_ms?: number;
  error_message?: string;
  started_at: string;
  completed_at?: string;
  created_at: string;
}

export interface HumanFeedback {
  id: string;
  user_id: string;
  message_id: string;
  session_id: string;
  rating: number;
  feedback_type: string;
  comment?: string;
  created_at: string;
}
