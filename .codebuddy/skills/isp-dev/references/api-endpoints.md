# API 端点完整参考

## Auth
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/auth/register | 注册 |
| POST | /api/auth/login | 登录 → JWT |

## Chat
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/chat | 会话列表 |
| POST | /api/chat | 创建会话 |
| GET | /api/chat/:id | 会话详情 |
| PUT | /api/chat/:id | 更新会话标题 |
| DELETE | /api/chat/:id | 删除会话 |
| POST | /api/chat/:id/messages | 发送消息（stream=true 流式） |
| DELETE | /api/chat/:id/messages/:messageId | 删除该消息及之后消息 |

## Agent
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/agent | 智能体列表 |
| POST | /api/agent | 创建智能体 |
| PUT | /api/agent/:id | 更新智能体 |
| DELETE | /api/agent/:id | 删除智能体 |
| POST | /api/agent/:id/execute | 执行智能体（stream=true 流式） |

## Workflow
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/workflow | 工作流列表 |
| POST | /api/workflow | 创建工作流 |
| PUT | /api/workflow/:id | 保存工作流 |
| DELETE | /api/workflow/:id | 删除工作流 |
| POST | /api/workflow/:id/execute | 执行工作流 |

## Knowledge Base
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/knowledge | 知识库列表 |
| POST | /api/knowledge | 创建知识库 |
| PUT | /api/knowledge/:id | 更新知识库 |
| DELETE | /api/knowledge/:id | 删除知识库 |
| POST | /api/knowledge/ask | 问答 |

## Tools
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/tools | 工具列表 |
| POST | /api/tools | 创建工具 |
| PUT | /api/tools/:id | 更新工具 |
| DELETE | /api/tools/:id | 删除工具 |
| POST | /api/tools/:id/execute | 执行工具 |

## Memory
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/memory | 记忆列表 |
| POST | /api/memory | 创建记忆 |
| PUT | /api/memory/:id | 更新记忆 |
| DELETE | /api/memory/:id | 删除记忆 |
| POST | /api/memory/search | 语义搜索 |

## 其他
| 模块 | 路径前缀 | 核心端点 |
|------|---------|---------|
| 模板市场 | /api/marketplace | GET agents / workflows, POST install |
| 评估系统 | /api/eval | GET/POST/DELETE runs, GET/POST feedback |
| 费用管理 | /api/cost | GET logs / summary / quota |
| 集成管理 | /api/integration | CRUD + POST test |
| 安全策略 | /api/safety | CRUD rules, POST check |
| Prompt管理 | /api/prompt | CRUD + POST render |
| 仪表盘 | /api/analytics | GET dashboard / daily-usage |

## 通用约定
- 认证：Header `Authorization: Bearer <jwt>`
- 响应格式：`{ success: boolean, data?: T, error?: { code, detail }, message?: string }`
- 分页：Query `page=1&page_size=20` → 返回 `{ data: T[], pagination: { page, page_size, total, total_pages } }`
