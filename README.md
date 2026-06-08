# IntelligentServicePlatform

基于大语言模型的全栈智能服务中台，面向客服、研发、数据分析等场景提供 AI 对话、Agent 自动化与工作流编排能力。

## 业务背景

企业和团队在日常运营中面临大量重复性咨询、文档检索和流程自动化需求。本项目构建了一个可落地的 AI 中台，让业务人员通过对话即可获取知识、让开发者通过可视化编排即可搭建自动化流程，降低 AI 应用的门槛。

## 功能模块

| 模块 | 说明 |
|------|------|
| 智能对话 | 多轮 AI 对话、流式响应、Prompt 模板注入、消息编辑重发、用户反馈 |
| 智能体 | 自定义 Agent（系统提示词 + 模型 + 工具 + 知识库 + 记忆），模板市场一键安装 |
| 工作流引擎 | 基于 LangGraph 的可视化编排，支持 RAG 问答等复合流程 |
| 知识库 | 文档上传、语义分块、向量检索、知识问答 |
| 工具集 | 注册自定义工具，供 Agent 和 Workflow 调用 |
| 记忆系统 | 用户级语义记忆，增强多轮对话连续性 |
| 内容安全 | 消息发送前自动安全检查，拦截敏感内容 |
| 评估统计 | 对话质量评估、用户反馈统计 |
| 费用管理 | Token 消耗追踪、配额管控、成本统计 |
| 文档导出 | 对话导出为 PDF / Markdown / Excel / Word / JSON |

## 技术栈

**前端**：React 19 + TypeScript + Vite + Ant Design 6 + Tailwind CSS 4 + React Query 5 + React Flow

**后端**：Node.js + Express + TypeScript + LangChain/LangGraph + OpenAI 兼容 SDK

**数据层**：MySQL + Redis

**AI 模型**：智谱 GLM-4-Flash（OpenAI 兼容协议）

**工程化**：ESLint + Prettier + Commitlint + Husky

## 项目结构

```
├── font-end/               # 前端 SPA
│   └── src/pages/           # 页面组件（chat/agent/workflow/knowledge/tools/...）
├── service-side/            # 后端 API
│   └── src/modules/          # 业务模块（routes → controller → service 三层架构）
├── .codebuddy/              # IDE 开发配置（Skill + MCP Server）
├── COMMERCIALIZATION-PLAN.md
└── DRD-V2.1.md
```

## 快速开始

```bash
# 1. 安装依赖
cd font-end && pnpm install
cd ../service-side && pnpm install

# 2. 配置环境变量
cp service-side/.env.example service-side/.env
# 编辑 .env 填入数据库密码和 API Key

# 3. 初始化数据库
cd service-side && pnpm db:migrate

# 4. 启动后端
cd service-side && pnpm dev

# 5. 启动前端
cd font-end && pnpm dev
```

## 架构特点

- 全栈 TypeScript，类型安全贯穿前后端
- 后端三层架构：Routes → Controller → Service
- 多租户数据隔离（organization_id + user_id）
- JWT 认证 + Zod 输入校验 + 分级限流
- SSE 流式响应 + AbortController 中止
- 发送前安全检查 + 配额实时扣减
