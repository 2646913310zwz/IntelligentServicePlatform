export interface IUser {
  id: string;
  organization_id: string;
  username: string;
  email: string;
  password_hash: string;
  display_name: string;
  avatar_url?: string;
  role: UserRole;
  status: UserStatus;
  quota_limit?: number;
  quota_used?: number;
  created_at: Date;
  updated_at: Date;
  last_login_at?: Date;
}

export type UserRole = 'super_admin' | 'admin' | 'editor' | 'viewer';
export type UserStatus = 'active' | 'inactive' | 'banned';

export interface IOrganization {
  id: string;
  name: string;
  slug: string;
  plan: string;
  status: OrganizationStatus;
  settings: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

export type OrganizationStatus = 'active' | 'suspended' | 'deleted';

export interface IChatSession {
  id: string;
  user_id: string;
  organization_id: string;
  title: string;
  agent_id?: string;
  workflow_id?: string;
  status: ChatSessionStatus;
  message_count: number;
  total_tokens: number;
  created_at: Date;
  updated_at: Date;
}

export type ChatSessionStatus = 'active' | 'archived';

export interface IMessage {
  id: string;
  session_id: string;
  role: MessageRole;
  content: string;
  tool_calls?: IToolCall[];
  tool_call_id?: string;
  metadata: Record<string, unknown>;
  tokens?: number;
  created_at: Date;
}

export type MessageRole = 'user' | 'assistant' | 'system' | 'tool';

export interface IToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  result?: unknown;
  error?: string;
}

export interface IKnowledgeBase {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  embedding_model: string;
  chunk_size: number;
  chunk_overlap: number;
  document_count: number;
  status: KnowledgeBaseStatus;
  created_at: Date;
  updated_at: Date;
}

export type KnowledgeBaseStatus = 'processing' | 'ready' | 'error';

export interface IDocument {
  id: string;
  knowledge_base_id: string;
  filename: string;
  file_type: string;
  file_size: number;
  file_path: string;
  chunk_count: number;
  status: DocumentStatus;
  error_message?: string;
  created_at: Date;
  updated_at: Date;
}

export type DocumentStatus = 'uploading' | 'processing' | 'completed' | 'error';

export interface IDocumentChunk {
  id: string;
  document_id: string;
  knowledge_base_id: string;
  content: string;
  embedding?: number[];
  chunk_index: number;
  metadata: Record<string, unknown>;
  created_at: Date;
}

export interface ITool {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description?: string;
  tool_type: ToolType;
  config: Record<string, unknown>;
  input_schema?: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export type ToolType = 'sql_query' | 'http_api' | 'email' | 'ticket' | 'custom';

export interface IAgent {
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
  status: AgentStatus;
  config: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

export type AgentStatus = 'draft' | 'active' | 'archived';

export interface IWorkflow {
  id: string;
  organization_id: string;
  name: string;
  description?: string;
  graph: IWorkflowGraph;
  max_tokens?: number;
  max_steps?: number;
  status: WorkflowStatus;
  created_at: Date;
  updated_at: Date;
}

export type WorkflowStatus = 'draft' | 'active' | 'archived';

export interface IWorkflowGraph {
  nodes: IWorkflowNode[];
  edges: IWorkflowEdge[];
}

export interface IWorkflowNode {
  id: string;
  type: WorkflowNodeType;
  label: string;
  config: Record<string, unknown>;
  position: { x: number; y: number };
}

export type WorkflowNodeType = 'input' | 'llm' | 'retriever' | 'tool' | 'condition' | 'output';

export interface IWorkflowEdge {
  id: string;
  source: string;
  target: string;
  condition?: string;
  label?: string;
}

export interface IWorkflowExecution {
  id: string;
  workflow_id: string;
  status: ExecutionStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  node_results: INodeResult[];
  total_tokens: number;
  total_cost: number;
  duration_ms: number;
  error_message?: string;
  started_at: Date;
  completed_at?: Date;
  created_at: Date;
}

export type ExecutionStatus = 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

export interface INodeResult {
  node_id: string;
  node_type: string;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  tokens?: number;
  duration_ms: number;
  status: ExecutionStatus;
  error?: string;
}

export interface IUserMemory {
  id: string;
  user_id: string;
  organization_id: string;
  memory_type: MemoryType;
  content: string;
  embedding?: number[];
  importance: number;
  metadata: Record<string, unknown>;
  created_at: Date;
  updated_at: Date;
}

export type MemoryType = 'preference' | 'fact' | 'summary' | 'episode';

export interface IMemoryGraphEdge {
  id: string;
  source_memory_id: string;
  target_memory_id: string;
  relation_type: string;
  weight: number;
}

export interface IEvaluationRun {
  id: string;
  organization_id: string;
  name: string;
  eval_type: EvalType;
  config: Record<string, unknown>;
  metrics: IEvaluationMetric[];
  status: ExecutionStatus;
  started_at: Date;
  completed_at?: Date;
  created_at: Date;
}

export type EvalType = 'prompt_ab' | 'agent_success' | 'rag_precision' | 'tool_accuracy';

export interface IEvaluationMetric {
  id: string;
  evaluation_run_id: string;
  metric_name: string;
  metric_value: number;
  threshold?: number;
  passed: boolean;
  details: Record<string, unknown>;
  created_at: Date;
}

export interface IHumanFeedback {
  id: string;
  user_id: string;
  message_id: string;
  session_id: string;
  rating: number;
  feedback_type: FeedbackType;
  comment?: string;
  created_at: Date;
}

export type FeedbackType = 'thumbs_up' | 'thumbs_down' | 'rating' | 'correction';

export interface ICostLog {
  id: string;
  organization_id: string;
  user_id: string;
  resource_type: CostResourceType;
  resource_id: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost: number;
  created_at: Date;
}

export type CostResourceType = 'chat' | 'agent' | 'workflow' | 'embedding';

export interface IUserQuota {
  id: string;
  user_id: string;
  organization_id: string;
  daily_limit: number;
  monthly_limit: number;
  daily_used: number;
  monthly_used: number;
  last_reset_at: Date;
  created_at: Date;
  updated_at: Date;
}

export interface IAgentTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  system_prompt: string;
  model: string;
  config: Record<string, unknown>;
  install_count: number;
  rating: number;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

export interface IWorkflowTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  graph: IWorkflowGraph;
  install_count: number;
  rating: number;
  created_by?: string;
  created_at: Date;
  updated_at: Date;
}

export interface IPromptTemplate {
  id: string;
  organization_id: string;
  name: string;
  version: string;
  content: string;
  variables: string[];
  is_published: boolean;
  ab_test_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface IIntegration {
  id: string;
  organization_id: string;
  name: string;
  integration_type: IntegrationType;
  config: Record<string, unknown>;
  enabled: boolean;
  last_tested_at?: Date;
  test_status?: string;
  created_at: Date;
  updated_at: Date;
}

export type IntegrationType = 'database' | 'api' | 'third_party';

export interface ISafetyRule {
  id: string;
  organization_id: string;
  rule_type: SafetyRuleType;
  pattern?: string;
  action: SafetyAction;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export type SafetyRuleType = 'prompt_injection' | 'pii' | 'content_filter' | 'tool_permission';
export type SafetyAction = 'block' | 'warn' | 'log' | 'mask';

export interface IPaginationParams {
  page: number;
  page_size: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface IPaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export interface IApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: {
    code: string;
    detail: string;
  };
}
