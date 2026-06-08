-- ============================================
-- 基础业务表
-- ============================================

CREATE TABLE IF NOT EXISTS organizations (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(200) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  plan VARCHAR(50) DEFAULT 'free',
  status VARCHAR(20) DEFAULT 'active',
  settings JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  avatar_url TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'viewer',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  quota_limit INTEGER DEFAULT 1000000,
  quota_used INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  last_login_at DATETIME,
  CONSTRAINT fk_users_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_users_org ON users(organization_id);
CREATE INDEX idx_users_email ON users(email);

-- ============================================
-- Chat 对话系统
-- ============================================

CREATE TABLE IF NOT EXISTS chat_sessions (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36) NOT NULL,
  organization_id VARCHAR(36) NOT NULL,
  title VARCHAR(200) DEFAULT '新对话',
  agent_id VARCHAR(36),
  workflow_id VARCHAR(36),
  status VARCHAR(20) DEFAULT 'active',
  message_count INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sessions_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_sessions_user ON chat_sessions(user_id);
CREATE INDEX idx_sessions_org ON chat_sessions(organization_id);

CREATE TABLE IF NOT EXISTS messages (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  session_id VARCHAR(36) NOT NULL,
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  tool_calls JSON,
  tool_call_id VARCHAR(255),
  metadata JSON,
  tokens INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_messages_session FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);

CREATE INDEX idx_messages_session ON messages(session_id);
CREATE INDEX idx_messages_created ON messages(session_id, created_at);

-- ============================================
-- Knowledge 知识库系统
-- ============================================

CREATE TABLE IF NOT EXISTS knowledge_bases (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  embedding_model VARCHAR(100) DEFAULT 'embedding-3',
  chunk_size INTEGER DEFAULT 1000,
  chunk_overlap INTEGER DEFAULT 200,
  document_count INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'ready',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_kb_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_kb_org ON knowledge_bases(organization_id);

CREATE TABLE IF NOT EXISTS documents (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  knowledge_base_id VARCHAR(36) NOT NULL,
  filename VARCHAR(500) NOT NULL,
  file_type VARCHAR(100) NOT NULL,
  file_size BIGINT DEFAULT 0,
  file_path TEXT NOT NULL,
  chunk_count INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'uploading',
  error_message TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_docs_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
);

CREATE INDEX idx_docs_kb ON documents(knowledge_base_id);

CREATE TABLE IF NOT EXISTS document_chunks (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  document_id VARCHAR(36) NOT NULL,
  knowledge_base_id VARCHAR(36) NOT NULL,
  content TEXT NOT NULL,
  embedding JSON,
  chunk_index INTEGER NOT NULL,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_chunks_doc FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_chunks_kb FOREIGN KEY (knowledge_base_id) REFERENCES knowledge_bases(id) ON DELETE CASCADE
);

CREATE INDEX idx_chunks_kb ON document_chunks(knowledge_base_id);
CREATE INDEX idx_chunks_doc ON document_chunks(document_id);

-- ============================================
-- Tools 工具系统
-- ============================================

CREATE TABLE IF NOT EXISTS tools (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(100) NOT NULL,
  display_name VARCHAR(200) NOT NULL,
  description TEXT,
  tool_type VARCHAR(50) NOT NULL,
  config JSON,
  input_schema JSON,
  output_schema JSON,
  enabled BOOLEAN DEFAULT true,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tools_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_tools_org ON tools(organization_id);

-- ============================================
-- Agent 智能体系统
-- ============================================

CREATE TABLE IF NOT EXISTS agents (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  system_prompt TEXT NOT NULL,
  model VARCHAR(100) DEFAULT 'gpt-4o',
  temperature FLOAT DEFAULT 0.7,
  max_tokens INTEGER DEFAULT 4000,
  max_iterations INTEGER DEFAULT 5,
  tools JSON,
  knowledge_bases JSON,
  memory_enabled BOOLEAN DEFAULT false,
  safety_enabled BOOLEAN DEFAULT false,
  status VARCHAR(20) DEFAULT 'draft',
  config JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_agents_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_agents_org ON agents(organization_id);

CREATE TABLE IF NOT EXISTS agent_checkpoints (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  agent_id VARCHAR(36) NOT NULL,
  session_id VARCHAR(36) NOT NULL,
  checkpoint_data JSON NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkpoints_agent FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
);

CREATE INDEX idx_checkpoints_agent ON agent_checkpoints(agent_id, session_id);

-- ============================================
-- Workflow 工作流系统
-- ============================================

CREATE TABLE IF NOT EXISTS workflows (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  graph JSON NOT NULL,
  max_tokens INTEGER DEFAULT 8000,
  max_steps INTEGER DEFAULT 20,
  status VARCHAR(20) DEFAULT 'draft',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_workflows_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_workflows_org ON workflows(organization_id);

CREATE TABLE IF NOT EXISTS workflow_executions (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  workflow_id VARCHAR(36) NOT NULL,
  status VARCHAR(20) DEFAULT 'pending',
  input JSON,
  output JSON,
  node_results JSON,
  total_tokens INTEGER DEFAULT 0,
  total_cost DECIMAL(10, 6) DEFAULT 0,
  duration_ms INTEGER DEFAULT 0,
  error_message TEXT,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_wf_exec_workflow FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

CREATE INDEX idx_wf_exec_workflow ON workflow_executions(workflow_id);

-- ============================================
-- Memory 记忆系统
-- ============================================

CREATE TABLE IF NOT EXISTS user_memory (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36) NOT NULL,
  organization_id VARCHAR(36) NOT NULL,
  memory_type VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  embedding JSON,
  importance INTEGER DEFAULT 5,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_memory_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_memory_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_memory_user ON user_memory(user_id);
CREATE INDEX idx_memory_type ON user_memory(user_id, memory_type);

CREATE TABLE IF NOT EXISTS memory_graph (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  source_memory_id VARCHAR(36) NOT NULL,
  target_memory_id VARCHAR(36) NOT NULL,
  relation_type VARCHAR(100) NOT NULL,
  weight FLOAT DEFAULT 1.0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_graph_src FOREIGN KEY (source_memory_id) REFERENCES user_memory(id) ON DELETE CASCADE,
  CONSTRAINT fk_graph_tgt FOREIGN KEY (target_memory_id) REFERENCES user_memory(id) ON DELETE CASCADE
);

CREATE INDEX idx_memory_graph_src ON memory_graph(source_memory_id);
CREATE INDEX idx_memory_graph_tgt ON memory_graph(target_memory_id);

-- ============================================
-- Eval 评估系统
-- ============================================

CREATE TABLE IF NOT EXISTS evaluation_runs (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  eval_type VARCHAR(50) NOT NULL,
  config JSON,
  status VARCHAR(20) DEFAULT 'pending',
  score FLOAT,
  duration_ms INTEGER DEFAULT 0,
  error_message TEXT,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_eval_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_eval_org ON evaluation_runs(organization_id);

CREATE TABLE IF NOT EXISTS evaluation_metrics (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  evaluation_run_id VARCHAR(36) NOT NULL,
  metric_name VARCHAR(100) NOT NULL,
  metric_value FLOAT NOT NULL,
  threshold FLOAT,
  passed BOOLEAN DEFAULT false,
  details JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_eval_metrics_run FOREIGN KEY (evaluation_run_id) REFERENCES evaluation_runs(id) ON DELETE CASCADE
);

CREATE INDEX idx_eval_metrics_run ON evaluation_metrics(evaluation_run_id);

CREATE TABLE IF NOT EXISTS human_feedback (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36) NOT NULL,
  message_id VARCHAR(36) NOT NULL,
  session_id VARCHAR(36) NOT NULL,
  rating INTEGER NOT NULL,
  feedback_type VARCHAR(20) NOT NULL,
  comment TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_feedback_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_feedback_msg FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
  CONSTRAINT fk_feedback_session FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
);

CREATE INDEX idx_feedback_user ON human_feedback(user_id);
CREATE INDEX idx_feedback_msg ON human_feedback(message_id);

-- ============================================
-- Cost 成本系统
-- ============================================

CREATE TABLE IF NOT EXISTS llm_cost_logs (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  user_id VARCHAR(36) NOT NULL,
  resource_type VARCHAR(50) NOT NULL,
  resource_id VARCHAR(36) NOT NULL,
  model VARCHAR(100) NOT NULL,
  prompt_tokens INTEGER DEFAULT 0,
  completion_tokens INTEGER DEFAULT 0,
  total_tokens INTEGER DEFAULT 0,
  cost DECIMAL(10, 6) DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cost_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE,
  CONSTRAINT fk_cost_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_cost_org ON llm_cost_logs(organization_id);
CREATE INDEX idx_cost_user ON llm_cost_logs(user_id);
CREATE INDEX idx_cost_date ON llm_cost_logs(organization_id, created_at);

CREATE TABLE IF NOT EXISTS user_quota (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  user_id VARCHAR(36) NOT NULL,
  organization_id VARCHAR(36) NOT NULL,
  daily_limit INTEGER DEFAULT 100000,
  monthly_limit INTEGER DEFAULT 3000000,
  daily_used INTEGER DEFAULT 0,
  monthly_used INTEGER DEFAULT 0,
  last_reset_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_quota_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_quota_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_quota_user ON user_quota(user_id);

-- ============================================
-- Safety 安全系统
-- ============================================

CREATE TABLE IF NOT EXISTS safety_rules (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  rule_type VARCHAR(50) NOT NULL,
  pattern TEXT,
  action VARCHAR(20) NOT NULL,
  enabled BOOLEAN DEFAULT true,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_safety_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_safety_org ON safety_rules(organization_id);

-- ============================================
-- Prompt 管理系统
-- ============================================

CREATE TABLE IF NOT EXISTS prompt_templates (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  version VARCHAR(20) DEFAULT '1.0.0',
  content TEXT NOT NULL,
  variables JSON,
  is_published BOOLEAN DEFAULT false,
  ab_test_id VARCHAR(36),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_prompt_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_prompt_org ON prompt_templates(organization_id);

-- ============================================
-- Marketplace
-- ============================================

CREATE TABLE IF NOT EXISTS agent_templates (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(100) NOT NULL,
  system_prompt TEXT NOT NULL,
  model VARCHAR(100) DEFAULT 'gpt-4o',
  config JSON,
  install_count INTEGER DEFAULT 0,
  rating FLOAT DEFAULT 0,
  created_by VARCHAR(36),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS workflow_templates (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(100) NOT NULL,
  graph JSON NOT NULL,
  install_count INTEGER DEFAULT 0,
  rating FLOAT DEFAULT 0,
  created_by VARCHAR(36),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS prompt_store (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(100) NOT NULL,
  content TEXT NOT NULL,
  variables JSON,
  install_count INTEGER DEFAULT 0,
  rating FLOAT DEFAULT 0,
  created_by VARCHAR(36),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS marketplace_installs (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  template_type VARCHAR(20) NOT NULL,
  template_id VARCHAR(36) NOT NULL,
  installed_resource_id VARCHAR(36) NOT NULL,
  installed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_marketplace_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_marketplace_org ON marketplace_installs(organization_id);

-- ============================================
-- Integration 集成
-- ============================================

CREATE TABLE IF NOT EXISTS integrations (
  id VARCHAR(36) PRIMARY KEY DEFAULT (UUID()),
  organization_id VARCHAR(36) NOT NULL,
  name VARCHAR(200) NOT NULL,
  integration_type VARCHAR(50) NOT NULL,
  config JSON,
  enabled BOOLEAN DEFAULT true,
  last_tested_at DATETIME,
  test_status VARCHAR(20),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_integration_org FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE
);

CREATE INDEX idx_integration_org ON integrations(organization_id);

INSERT IGNORE INTO agent_templates (id, name, description, category, system_prompt, model, config, install_count, rating) VALUES
('at-001', '客服助手', '智能客服对话助手，自动回答用户常见问题，支持多轮对话', '客服', '你是一个专业的客服助手。请用友好、耐心的语气回答用户的问题。如果无法回答，请引导用户联系人工客服。回答要简洁明了，避免过于冗长。', 'glm-4-flash', '{"temperature": 0.7, "max_tokens": 2000}', 128, 4.5),
('at-002', '代码助手', '编程辅助助手，支持代码生成、调试、重构和解释', '开发', '你是一个专业的编程助手。请帮助用户编写、调试和优化代码。回答时请提供完整的代码示例，并解释关键逻辑。支持 Python、JavaScript、TypeScript、Java 等主流语言。', 'glm-4-flash', '{"temperature": 0.3, "max_tokens": 4000}', 256, 4.8),
('at-003', '文档写作助手', '帮助用户撰写、编辑和优化各类文档', '写作', '你是一个专业的文档写作助手。请帮助用户撰写、编辑和优化各类文档，包括技术文档、报告、邮件等。注意文档的结构清晰、语言规范、逻辑严谨。', 'glm-4-flash', '{"temperature": 0.5, "max_tokens": 3000}', 96, 4.3),
('at-004', '数据分析助手', '帮助用户进行数据分析和可视化建议', '数据', '你是一个专业的数据分析助手。请帮助用户分析数据、生成SQL查询、提供可视化建议和数据洞察。回答时请提供具体的分析步骤和结论。', 'glm-4-flash', '{"temperature": 0.4, "max_tokens": 3000}', 64, 4.2),
('at-005', '翻译助手', '多语言翻译助手，支持中英日韩等主流语言互译', '翻译', '你是一个专业的翻译助手。请准确翻译用户提供的文本，保持原文的语义和语气。如果检测到专业术语，请提供准确的翻译并附注原文。支持中文、英文、日文、韩文等语言互译。', 'glm-4-flash', '{"temperature": 0.3, "max_tokens": 2000}', 192, 4.6);

INSERT IGNORE INTO workflow_templates (id, name, description, category, graph, install_count, rating) VALUES
('wt-001', 'RAG问答流程', '基于知识库的检索增强生成问答工作流', '知识库', '{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"retriever_1","type":"retriever","config":{"top_k":5}},{"id":"llm_1","type":"llm","config":{"prompt":"基于以下参考内容回答用户问题：\\n\\n{chunks}\\n\\n问题：{query}"}},{"id":"output_1","type":"output","config":{}}],"edges":[{"source":"input_1","target":"retriever_1"},{"source":"retriever_1","target":"llm_1"},{"source":"llm_1","target":"output_1"}]}', 88, 4.4),
('wt-002', '内容审核流程', '自动审核用户输入内容，检测违规信息', '安全', '{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"llm_check","type":"llm","config":{"prompt":"请审核以下内容是否包含违规信息（暴力、色情、政治敏感等）：\\n{query}\\n\\n请回复：合规/不合规，并说明原因。"}},{"id":"condition_1","type":"condition","config":{"expression":"result === '\''合规'\''"}},{"id":"output_pass","type":"output","config":{"label":"通过"}},{"id":"output_block","type":"output","config":{"label":"拦截"}}],"edges":[{"source":"input_1","target":"llm_check"},{"source":"llm_check","target":"condition_1"},{"source":"condition_1","target":"output_pass","condition":"result === true"},{"source":"condition_1","target":"output_block","condition":"result === false"}]}', 56, 4.1),
('wt-003', '多步推理流程', '复杂问题的分步推理工作流', '推理', '{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"llm_decompose","type":"llm","config":{"prompt":"请将以下复杂问题分解为多个子问题：\\n{query}"}},{"id":"llm_solve","type":"llm","config":{"prompt":"请逐步解决以下子问题，给出详细推理过程：\\n{content}"}},{"id":"llm_summary","type":"llm","config":{"prompt":"请综合以下推理结果，给出最终答案：\\n{content}"}},{"id":"output_1","type":"output","config":{}}],"edges":[{"source":"input_1","target":"llm_decompose"},{"source":"llm_decompose","target":"llm_solve"},{"source":"llm_solve","target":"llm_summary"},{"source":"llm_summary","target":"output_1"}]}', 42, 4.3);
