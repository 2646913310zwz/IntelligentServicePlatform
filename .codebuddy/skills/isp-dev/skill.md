# ISP (Intelligent Service Platform) 项目开发技能

## 项目概述

智慧服务平台 - 基于大语言模型的智能服务平台，支持知识库问答、代码生成、数据分析、智能体、工作流等场景。

## 技术栈

| 层 | 技术 |
|---|------|
| 前端 | React 19 + TypeScript 6 + Vite 8 + Ant Design 6 + Tailwind CSS 4 + React Query 5 + React Flow 12 |
| 后端 | Node.js + Express + TypeScript + LangChain/LangGraph + OpenAI SDK |
| 数据库 | MySQL (mysql2) |
| 包管理 | pnpm |
| AI 模型 | 智谱 GLM-4-Flash (兼容 OpenAI 协议) |

## 目录结构

```
IntelligentServicePlatform/
├── font-end/                    # 前端
│   ├── src/pages/               # 页面组件
│   │   ├── chat/                # 智能对话
│   │   ├── agent/               # 智能体管理
│   │   ├── workflow/            # 工作流编辑器
│   │   ├── knowledge/           # 知识库管理
│   │   ├── tools/               # 工具集
│   │   ├── memory/              # 记忆管理
│   │   ├── marketplace/         # 模板市场
│   │   ├── eval/                # 评估系统
│   │   ├── cost/                # 费用管理
│   │   ├── dashboard/           # 仪表盘
│   │   ├── prompt/              # Prompt 管理
│   │   ├── integration/         # 集成管理
│   │   └── safety/              # 安全策略
│   ├── src/api/                 # API 封装层
│   ├── src/components/layout/   # 布局组件
│   └── src/types/               # TypeScript 类型定义
├── service-side/                # 后端
│   ├── src/modules/             # 业务模块（每模块含 routes/controller/service）
│   ├── src/services/            # 核心服务
│   │   ├── ai/                  # AI 服务（chatCompletion, streamChat, embeddingService）
│   │   ├── langgraph/           # LangGraph 工作流引擎
│   │   └── safety/              # 安全检查服务
│   ├── src/database/            # 数据库连接
│   ├── src/middlewares/          # 中间件（auth, errorHandler, validator, logger）
│   ├── src/config/              # 环境配置
│   └── src/types/               # 类型定义
└── .codebuddy/                  # IDE 开发配置
    ├── skills/                  # 自定义技能
    ├── memory/                  # 会话记忆
    └── mcp.json                 # MCP 配置（如有）
```

## 开发约定

### 前端
- 页面组件使用 `export default function XxxPage()` 模式
- API 调用统一在 `src/api/` 中封装，使用 `api.get/api.post/api.put/api.delete`
- 状态管理使用 React Query (`useQuery`/`useMutation`)
- UI 组件使用 Ant Design 6，图标用 `@ant-design/icons`
- Tailwind CSS `!` 前缀在新版中改为后缀 `!`（如 `!m-0` → `m-0!`）
- 流式响应使用 fetch + ReadableStream + AbortController

### 后端
- 路由 → controller → service 三层架构
- 数据库操作使用封装的 `query<T>()` 和 `execute()` 函数
- 错误处理统一用 `AppError` 类 + `errorHandler` 中间件
- JWT 认证通过 `authenticate` 中间件
- 安全调用通过 `checkContentSafety()` 服务函数
- 成本记录使用 `recordCost()` 并同步更新 `user_quota`

### 数据隔离
- 所有业务数据按 `organization_id` 隔离
- 用户级数据按 `user_id` 隔离
- 智能体、工作流、知识库均绑定组织

## 常用模式

### 前端编辑模式
```tsx
const [editingId, setEditingId] = useState<string | null>(null);
// 创建按钮 → 重置状态 + form.resetFields()
// 编辑按钮 → setEditingId + form.setFieldsValue(record)
// 提交 → editingId ? updateMutation.mutate() : createMutation.mutate()
// Modal: title={editingId ? '编辑' : '创建'}, okText={editingId ? '更新' : '创建'}
```

### 后端 validation
使用 Zod schema + `validate()` 中间件：
```ts
const schema = z.object({ name: z.string().min(1) });
router.post('/', validate(schema), async (req, res) => { ... });
```

### 配额扣减模式
```ts
await execute('UPDATE user_quota SET daily_used = daily_used + ?, monthly_used = monthly_used + ? WHERE user_id = ?', [tokens, tokens, userId]);
```

## 安全约束
- 发送消息/Agent 执行前必须调用 `checkContentSafety()`
- 不支持 `eval()` / `new Function()` 执行用户代码
- API Key 存储在 `.env` 中，不在代码中硬编码
- 数据库密码使用环境变量

## 可用脚本

全部脚本均通过 `npx tsx scripts/<name>.ts` 在项目根目录执行。

| 脚本 | 用途 | 何时调用 |
|------|------|----------|
| `scripts/check-deps.ts` | 前后端依赖一致性检查：共享依赖版本是否一致、已知风险包 | 安装/更新依赖后、PR 提交前 |
| `scripts/db-health.ts` | 数据库健康诊断：连通性、表完整性、数据量、关键索引 | 启动后端前、数据库异常排查 |
| `scripts/env-validate.ts` | .env 配置校验：必填项缺失、BASE_URL 格式、API Key 有效性 | 修改 .env 后、部署前 |
| `scripts/dev.sh` | 快速启动开发环境（前端/后端/全部） | 本地开发启动 |
| `scripts/check.sh` | 代码质量检查（lint + typecheck） | 提交前 |
| `scripts/db-init.sh` | 初始化数据库 | 首次部署 |
| `scripts/health-check.ps1` | Windows API 健康检查 | 调试后端 |

### 脚本开发约定
- TypeScript 脚本使用 ESM 模块，通过 `npx tsx` 执行
- 退出码 0 = 正常，非 0 = 有错误
- 必须彩色输出：绿色 ✓ = 正常，黄色 ⚠ = 警告，红色 ✗ = 错误

## 项目完成度
- ✅ Agent 知识库/工具关联 — 创建/编辑时多选挂载
- ✅ Agent/Memory/Safety 编辑功能 — 完整 CRUD
- ✅ 工作流执行历史 — 显示最近 5 条记录
- ✅ 全局 Error 处理 — 12 个业务页面全部兜底
- ✅ 知识库/工具集搜索 + 分页
- ✅ 对话导出 — PDF/Markdown/Excel/Word/JSON/TXT
- ⚠️ Prompt 模板 render 功能前端仅 ChatPage 调用
- ⚠️ 注册页面缺少确认密码和验证码
