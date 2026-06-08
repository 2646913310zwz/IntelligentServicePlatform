# Project Memory - IntelligentServicePlatform

## Tech Stack
- Backend: Node.js + TypeScript + Express
- Frontend: React + TypeScript + Vite + Ant Design + Tailwind CSS
- Database: MySQL (via `mysql2`)
- Cache: Redis
- AI: OpenAI-compatible SDK (configured for 智谱AI GLM)
- Workflow Engine: LangGraph

## AI Provider Configuration
- Provider: 智谱AI (ZhipuAI/BigModel)
- Base URL: `https://open.bigmodel.cn/api/paas/v4` (only up to version path, SDK auto-appends `/chat/completions`)
- Model: `glm-4-flash` (valid ZhipuAI models: glm-4-flash, glm-4-plus, glm-4, glm-4v, glm-4v-flash, glm-4-air, glm-4-long)
- Embedding: `embedding-3`

## Common Pitfalls
1. **OPENAI_BASE_URL**: Do NOT include `/chat/completions` in the base URL — OpenAI SDK appends it automatically. Doing so causes 404.
2. **Model name**: `glm-5.1` is NOT a valid ZhipuAI model. Use `glm-4-flash` or other GLM-4 series.

## Project Conventions
- All dates displayed as `YYYY-MM-DD HH:mm:ss` format
- Code: ESLint + Prettier + Commitlint + Husky configured
- Custom CodeBuddy skill: `isp-dev` in `.codebuddy/skills/isp-dev/`
- MCP servers: DB server and API server in `service-side/mcp-servers/`
