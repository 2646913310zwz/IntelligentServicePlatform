import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { AppError } from '../../middlewares/errorHandler.js';
import { logger } from '../../middlewares/logger.js';
import { config as globalConfig } from '../../config/index.js';
import type { ITool, IPaginatedResponse } from '../../types/models.js';

interface ToolCreate {
  name: string;
  display_name: string;
  description?: string;
  tool_type: string;
  config: Record<string, unknown>;
  input_schema?: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  enabled?: boolean;
}

export async function createTool(organizationId: string, input: ToolCreate): Promise<ITool> {
  const id = uuidv4();
  await execute(
    `INSERT INTO tools (id, organization_id, name, display_name, description, tool_type, config, input_schema, output_schema, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, organizationId, input.name, input.display_name, input.description ?? null, input.tool_type, JSON.stringify(input.config), input.input_schema ?? null, input.output_schema ?? null, input.enabled ?? true],
  );
  const result = await query<ITool>('SELECT * FROM tools WHERE id = ?', [id]);
  return result.rows[0]!;
}

export async function getTools(organizationId: string, page: number, pageSize: number): Promise<IPaginatedResponse<ITool>> {
  const offset = (page - 1) * pageSize;
  const [dataRes, countRes] = await Promise.all([
    query<ITool>('SELECT * FROM tools WHERE organization_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', [organizationId, pageSize, offset]),
    query<{ count: string }>('SELECT COUNT(*) as count FROM tools WHERE organization_id = ?', [organizationId]),
  ]);
  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  return { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } };
}

export async function getTool(id: string, organizationId: string): Promise<ITool> {
  const result = await query<ITool>('SELECT * FROM tools WHERE id = ? AND organization_id = ?', [id, organizationId]);
  if (!result.rows[0]) throw new AppError(404, 'TOOL_NOT_FOUND', '工具不存在');
  return result.rows[0];
}

export async function updateTool(id: string, organizationId: string, updates: Partial<ToolCreate>): Promise<ITool> {
  await getTool(id, organizationId);
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      fields.push(`${key} = ?`);
      values.push(typeof value === 'object' ? JSON.stringify(value) : value);
    }
  }
  if (fields.length === 0) return getTool(id, organizationId);
  fields.push('updated_at = NOW()');
  values.push(id);
  await execute(`UPDATE tools SET ${fields.join(', ')} WHERE id = ?`, values);
  return getTool(id, organizationId);
}

export async function deleteTool(id: string, organizationId: string): Promise<void> {
  await getTool(id, organizationId);
  await execute('DELETE FROM tools WHERE id = ?', [id]);
}

export async function executeTool(id: string, organizationId: string, params: Record<string, unknown>): Promise<unknown> {
  const tool = await getTool(id, organizationId);
  if (!tool.enabled) throw new AppError(400, 'TOOL_DISABLED', '工具已禁用');

  if (tool.tool_type === 'http_api') {
    const toolConfig = tool.config as Record<string, unknown>;
    const url = toolConfig.url as string;
    const method = (toolConfig.method as string) ?? 'POST';

    if (!url) throw new AppError(400, 'INVALID_CONFIG', '工具配置缺少 URL，请在编辑工具时填写 API URL');

    // 5 秒超时，防止请求卡死
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      // 支持在 config.headers 里配置自定义请求头（如 Authorization）
      const customHeaders = (toolConfig.headers as Record<string, string>) ?? {};
      // 如果没有手动配置 Authorization，自动注入系统 API Key
      if (!customHeaders.Authorization && !customHeaders.authorization && globalConfig.ai.apiKey) {
        customHeaders.Authorization = `Bearer ${globalConfig.ai.apiKey}`;
      }
      logger.info(`[executeTool] ${method} ${url}`);
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...customHeaders,
        },
        body: JSON.stringify(params),
        signal: controller.signal,
      });

      // 检查 HTTP 状态码
      if (!response.ok) {
        const text = await response.text().catch(() => '无法读取响应内容');
        throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}${text.length > 200 ? '...' : ''}`);
      }

      // 尝试解析 JSON，失败则尝试返回文本
      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        return response.json();
      }
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        return { raw: text };
      }
    } catch (err) {
      clearTimeout(timeout);

      if (err instanceof AppError) throw err;

      if ((err as { name?: string }).name === 'AbortError') {
        logger.error(`[executeTool] 请求超时: ${url}`);
        throw new AppError(408, 'TIMEOUT', `请求超时，目标 URL 无响应: ${url}`);
      }

      const message = err instanceof Error ? err.message : String(err);
      logger.error(`[executeTool] 请求失败: ${url} → ${message}`);

      // 根据错误类型给出友好提示
      if (message.includes('ECONNREFUSED') || message.includes('fetch failed')) {
        throw new AppError(502, 'FETCH_FAILED', `无法连接到目标 URL: ${url}。请检查：1) URL 是否正确 2) 目标服务是否已启动 3) 网络是否可达`);
      }
      if (message.includes('ENOTFOUND') || message.includes('DNS')) {
        throw new AppError(502, 'DNS_ERROR', `无法解析目标 URL 的域名: ${url}。请检查 URL 是否包含正确的域名`);
      }
      throw new AppError(502, 'FETCH_FAILED', `请求失败: ${message}`);
    }
  }

  // 其他类型暂未实现，返回明确提示
  const typeName: Record<string, string> = {
    sql_query: 'SQL 查询',
    email: '邮件发送',
    ticket: '工单创建',
    custom: '自定义',
  };
  throw new AppError(
    400,
    'NOT_IMPLEMENTED',
    `工具类型「${typeName[tool.tool_type] ?? tool.tool_type}」暂不支持执行，当前仅 HTTP API 类型可用`,
  );
}
