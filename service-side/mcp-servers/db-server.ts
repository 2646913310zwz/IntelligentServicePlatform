/**
 * ISP DB MCP Server - 提供数据库查询和检查能力
 * 启动: npx tsx mcp-servers/db-server.ts
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import mysql from 'mysql2/promise';

// 从环境变量读取数据库配置
const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: parseInt(process.env.DB_PORT ?? '3306', 10),
  database: process.env.DB_NAME ?? 'isp',
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  waitForConnections: true,
  connectionLimit: 5,
});

const server = new McpServer({
  name: 'isp-db-server',
  version: '1.0.0',
});

// ---- 工具: 查询表列表 ----
server.tool(
  'list_tables',
  '列出数据库中所有表',
  {},
  async () => {
    const [rows] = await pool.query('SHOW TABLES');
    const tables = (rows as Record<string, string>[]).map((r) => Object.values(r)[0]);
    return { content: [{ type: 'text', text: JSON.stringify(tables, null, 2) }] };
  },
);

// ---- 工具: 执行 SQL 查询 ----
server.tool(
  'query_sql',
  '执行 SELECT 查询（只读）',
  { sql: z.string().describe('SELECT 查询语句') },
  async ({ sql }) => {
    const upper = sql.trim().toUpperCase();
    if (!upper.startsWith('SELECT') && !upper.startsWith('SHOW') && !upper.startsWith('DESC')) {
      return { content: [{ type: 'text', text: '错误：仅允许 SELECT/SHOW/DESC 查询' }] };
    }
    try {
      const [rows] = await pool.query(sql);
      return { content: [{ type: 'text', text: JSON.stringify(rows, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `查询失败: ${err instanceof Error ? err.message : err}` }] };
    }
  },
);

// ---- 工具: 检查表结构 ----
server.tool(
  'describe_table',
  '查看表结构',
  { table: z.string().describe('表名') },
  async ({ table }) => {
    try {
      const [rows] = await pool.query(`DESCRIBE \`${table}\``);
      return { content: [{ type: 'text', text: JSON.stringify(rows, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `查询失败: ${err instanceof Error ? err.message : err}` }] };
    }
  },
);

// ---- 工具: 检查数据统计 ----
server.tool(
  'check_data',
  '快速检查各业务表的数据量统计',
  {},
  async () => {
    const tables = [
      'users', 'organizations', 'chat_sessions', 'messages', 'agents',
      'workflows', 'knowledge_bases', 'documents', 'tools',
      'llm_cost_logs', 'user_memory', 'evaluation_runs', 'integrations',
      'agent_templates', 'workflow_templates', 'prompt_templates',
    ];
    const stats: Record<string, number> = {};
    for (const t of tables) {
      try {
        const [rows] = await pool.query(`SELECT COUNT(*) as count FROM \`${t}\``);
        stats[t] = (rows as { count: number }[])[0]?.count ?? 0;
      } catch {
        stats[t] = -1; // 表不存在
      }
    }
    return { content: [{ type: 'text', text: JSON.stringify(stats, null, 2) }] };
  },
);

// 启动
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('ISP DB MCP Server 已启动');
