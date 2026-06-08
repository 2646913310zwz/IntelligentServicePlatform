/**
 * ISP API MCP Server - 提供后端接口测试和检查能力
 * 启动: npx tsx mcp-servers/api-server.ts
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const baseUrl = process.env.API_BASE_URL ?? 'http://localhost:3000';
const token = process.env.API_TOKEN ?? '';

const server = new McpServer({
  name: 'isp-api-server',
  version: '1.0.0',
});

// ---- 工具: 发送 API 请求 ----
server.tool(
  'call_api',
  '调用后端 API 接口',
  {
    method: z.enum(['GET', 'POST', 'PUT', 'DELETE']).describe('HTTP 方法'),
    path: z.string().describe('API 路径，如 /api/chat'),
    body: z.string().optional().describe('JSON 请求体（POST/PUT 时使用）'),
  },
  async ({ method, path, body }) => {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body && method !== 'GET' ? body : undefined,
      });

      const text = await response.text();
      let json: unknown;
      try { json = JSON.parse(text); } catch { json = text; }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({ status: response.status, data: json }, null, 2),
        }],
      };
    } catch (err) {
      return { content: [{ type: 'text', text: `请求失败: ${err instanceof Error ? err.message : err}` }] };
    }
  },
);

// ---- 工具: 健康检查 ----
server.tool(
  'health_check',
  '检查所有后端接口是否可访问',
  {},
  async () => {
    const endpoints = [
      '/api/health',
      '/api/chat',
      '/api/agent',
      '/api/workflow',
      '/api/knowledge',
      '/api/tools',
      '/api/memory',
      '/api/marketplace/agents',
      '/api/marketplace/workflows',
      '/api/eval/runs',
      '/api/cost/summary',
      '/api/integration',
      '/api/safety/rules',
      '/api/prompt',
    ];
    const results: Record<string, number> = {};
    for (const ep of endpoints) {
      try {
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${baseUrl}${ep}`, { headers });
        results[ep] = res.status;
      } catch {
        results[ep] = -1;
      }
    }
    return { content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] };
  },
);

// ---- 工具: 获取 API 列表 ----
server.tool(
  'list_apis',
  '列出项目中所有可用的 API 端点',
  {},
  async () => {
    const apis = [
      { module: 'Auth', routes: ['POST /api/auth/register', 'POST /api/auth/login'] },
      { module: 'Chat', routes: ['GET /api/chat', 'POST /api/chat', 'GET /api/chat/:id', 'PUT /api/chat/:id', 'POST /api/chat/:id/messages', 'DELETE /api/chat/:id'] },
      { module: 'Agent', routes: ['GET /api/agent', 'POST /api/agent', 'PUT /api/agent/:id', 'DELETE /api/agent/:id', 'POST /api/agent/:id/execute'] },
      { module: 'Workflow', routes: ['GET /api/workflow', 'POST /api/workflow', 'PUT /api/workflow/:id', 'DELETE /api/workflow/:id', 'POST /api/workflow/:id/execute'] },
      { module: 'Knowledge', routes: ['GET /api/knowledge', 'POST /api/knowledge', 'PUT /api/knowledge/:id', 'DELETE /api/knowledge/:id', 'POST /api/knowledge/ask'] },
      { module: 'Tools', routes: ['GET /api/tools', 'POST /api/tools', 'PUT /api/tools/:id', 'DELETE /api/tools/:id', 'POST /api/tools/:id/execute'] },
      { module: 'Marketplace', routes: ['GET /api/marketplace/agents', 'GET /api/marketplace/workflows', 'POST /api/marketplace/install'] },
      { module: 'Memory', routes: ['GET /api/memory', 'POST /api/memory', 'PUT /api/memory/:id', 'DELETE /api/memory/:id', 'POST /api/memory/search'] },
      { module: 'Eval', routes: ['GET /api/eval/runs', 'POST /api/eval/runs', 'DELETE /api/eval/runs/:id', 'GET /api/eval/feedback', 'POST /api/eval/feedback'] },
      { module: 'Cost', routes: ['GET /api/cost/logs', 'GET /api/cost/summary', 'GET /api/cost/quota'] },
      { module: 'Integration', routes: ['GET /api/integration', 'POST /api/integration', 'PUT /api/integration/:id', 'DELETE /api/integration/:id', 'POST /api/integration/:id/test'] },
      { module: 'Safety', routes: ['GET /api/safety/rules', 'POST /api/safety/rules', 'PUT /api/safety/rules/:id', 'DELETE /api/safety/rules/:id', 'POST /api/safety/check'] },
      { module: 'Prompt', routes: ['GET /api/prompt', 'POST /api/prompt', 'PUT /api/prompt/:id', 'DELETE /api/prompt/:id', 'POST /api/prompt/:id/render'] },
      { module: 'Analytics', routes: ['GET /api/analytics/dashboard', 'GET /api/analytics/daily-usage'] },
    ];
    return { content: [{ type: 'text', text: JSON.stringify(apis, null, 2) }] };
  },
);

// 启动
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('ISP API MCP Server 已启动');
