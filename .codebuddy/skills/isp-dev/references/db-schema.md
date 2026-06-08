# 核心数据库表结构

## 核心业务表

| 表名 | 关键字段 | 说明 |
|------|---------|------|
| users | id, username, email, password_hash, role, organization_id | 用户 |
| organizations | id, name | 组织（多租户隔离） |
| chat_sessions | id, user_id, organization_id, title, message_count, total_tokens | 对话会话 |
| messages | id, session_id, role, content, tokens | 聊天消息 |
| agents | id, organization_id, name, system_prompt, model, tools, knowledge_bases, memory_enabled, safety_enabled | 智能体 |
| workflows | id, organization_id, name, graph(JSON) | 工作流 |
| knowledge_bases | id, organization_id, name, description | 知识库 |
| documents | id, knowledge_base_id, filename, content | 文档 |
| tools | id, organization_id, name, tool_type, config(JSON) | 工具 |
| integrations | id, organization_id, name, integration_type, config(JSON) | 集成 |

## 费用与配额

| 表名 | 说明 |
|------|------|
| llm_cost_logs | LLM 调用成本日志（organization_id, model, tokens, cost） |
| user_quota | 用户配额（daily_limit, monthly_limit, daily_used, monthly_used） |

## 模板市场

| 表名 | 说明 |
|------|------|
| agent_templates | Agent 模板（name, system_prompt, model, install_count） |
| workflow_templates | Workflow 模板（name, graph, install_count） |

## 记忆与评估

| 表名 | 说明 |
|------|------|
| user_memory | 用户记忆（user_id, content, embedding, importance） |
| evaluation_runs | 评估运行（eval_type, score, status） |
| human_feedback | 用户反馈（message_id, rating, feedback_type） |

## 数据隔离规则
- 所有业务表按 `organization_id` + `user_id` 隔离
- 模板市场是全局表，无需隔离
- 成本日志按 `organization_id` 查询
