# IntelligentServicePlatform

基于大语言模型的全栈智能服务中台，面向客服、研发、数据分析等场景提供 AI 对话、Agent 自动化与工作流编排能力。

## 功能模块

| 模块 | 说明 |
|------|------|
| 智能对话 | 多轮 AI 对话、流式 SSE 响应、Prompt 模板注入、消息编辑重发、👍/👎 反馈、对话导出为 PDF / Markdown / Excel / Word / JSON / TXT |
| 智能体 | 自定义 Agent（系统提示词 + 模型 + 工具 + 知识库 + 记忆），模板市场一键安装，支持编辑、状态切换、测试执行 |
| 工作流引擎 | 基于 LangGraph 的可视化编排，支持 RAG 问答等复合流程，展示执行历史 |
| 知识库 | 文档上传、语义分块、向量检索、知识问答，支持搜索和分页 |
| 工具集 | 注册自定义 HTTP API / SQL / 邮件 / 工单工具，供 Agent 和 Workflow 调用，支持搜索和分页 |
| 记忆系统 | 用户级语义记忆，支持创建、编辑、搜索、删除，增强多轮对话连续性 |
| 内容安全 | 消息发送前自动安全检查，支持注入防护、数据脱敏、内容过滤、工具权限控制，规则可编辑 |
| 评估统计 | 对话质量评估运行记录、用户反馈统计 |
| 费用管理 | Token 消耗追踪、配额管控、成本统计、消费报表 |
| 模板市场 | Agent 和 Workflow 模板浏览，一键安装到组织 |
| Prompt 管理 | Prompt 模板创建、编辑、版本管理 |
| 集成管理 | 第三方服务连接管理（数据库、API、Webhook 等） |
| 仪表盘 | 平台使用概览、趋势分析 |

## 技术栈

**前端**：React 19 + TypeScript + Vite + Ant Design 6 + Tailwind CSS 4 + React Query 5 + React Flow

**后端**：Node.js + Express + TypeScript + LangChain/LangGraph + OpenAI 兼容 SDK

**数据层**：MySQL + Redis

**AI 模型**：智谱 GLM-4-Flash（OpenAI 兼容协议）

**工程化**：ESLint + Prettier + Commitlint + Husky

## 项目结构

```
├── font-end/                 # 前端 SPA
│   └── src/pages/            # 13 个业务页面
│       ├── chat/             # 智能对话（流式响应、导出、反馈）
│       ├── agent/            # 智能体管理（知识库/工具关联）
│       ├── workflow/         # 工作流可视化编辑器
│       ├── knowledge/        # 知识库管理（搜索、分页）
│       ├── tools/            # 工具集（搜索、分页）
│       ├── memory/           # 语义记忆（增删改查）
│       ├── marketplace/      # 模板市场
│       ├── eval/             # 评估系统
│       ├── cost/             # 费用管理
│       ├── dashboard/        # 仪表盘
│       ├── analytics/        # 数据分析
│       ├── prompt/           # Prompt 模板管理
│       ├── integration/      # 集成管理
│       ├── safety/           # 安全策略
│       └── login/            # 登录注册
├── service-side/             # 后端 API
│   ├── src/modules/          # 业务模块（routes → controller → service 三层架构）
│   ├── src/services/         # 核心服务
│   │   ├── ai/               # AI 服务（chat、stream、embedding）
│   │   ├── langgraph/        # LangGraph 工作流引擎
│   │   ├── safety/           # 安全检查服务
│   │   └── export/           # 文档导出服务（PDF/Markdown/Excel/Word）
│   ├── mcp-servers/          # MCP Server（DB 查询 + API 健康检查）
│   └── src/database/         # 数据库迁移脚本
├── .codebuddy/               # IDE 开发配置
│   ├── skills/               # 自定义开发技能（诊断脚本 + 参考文档）
│   ├── memory/               # 跨会话记忆
│   └── mcp.json              # MCP Server 配置
└── README.md
```

## 快速开始

```bash
# 1. 安装依赖
cd font-end && pnpm install
cd ../service-side && pnpm install

# 2. 配置环境变量
cp service-side/.env.example service-side/.env
# 编辑 .env 填入数据库密码和 API Key（智谱 GLM-4-Flash）

# 3. 安装导出依赖（可选）
cd service-side && pnpm add pdfkit xlsx docx && pnpm add -D @types/pdfkit

# 4. 初始化数据库
cd service-side && pnpm db:migrate

# 5. 启动后端（http://localhost:3000）
cd service-side && pnpm dev

# 6. 启动前端（http://localhost:5173）
cd font-end && pnpm dev
```

## 架构特点

- 全栈 TypeScript，占比 85%+，零 TS/lint error
- 后端三层架构：Routes → Controller → Service
- 多租户数据隔离（organization_id + user_id）
- JWT 认证 + Zod 输入校验 + 分级限流
- SSE 流式响应 + AbortController 可中止
- 全页面 Error 状态兜底 + 重试机制
- 发送前内容安全检查 + 配额实时扣减
- 统一响应格式 `{ success, data, error }`，分页 `{ data, pagination: { page, total, total_pages } }`
