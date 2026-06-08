import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.js';
import { success, created } from '../../utils/response.js';
import { parsePagination } from '../../utils/pagination.js';
import { v4 as uuidv4 } from 'uuid';
import { query, execute } from '../../database/connection.js';
import { validate } from '../../middlewares/validator.js';
import { z } from 'zod';
import type { AuthRequest } from '../../types/express.js';
import type { Response } from 'express';
import type { IAgentTemplate, IWorkflowTemplate } from '../../types/models.js';

const installSchema = z.object({
  template_id: z.string().min(1, '模板ID不能为空'),
  template_type: z.enum(['agent', 'workflow']),
});

const router: Router = Router();
router.use(authenticate);

// ---------- 自动种子数据：确保模板市场有默认数据 ----------
let seeded = false;
async function ensureMarketplaceSeed(): Promise<void> {
  if (seeded) return;
  try {
    const agentCount = await query<{ count: string }>('SELECT COUNT(*) as count FROM agent_templates');
    if (parseInt(agentCount.rows[0]?.count ?? '0', 10) === 0) {
      await execute(
        `INSERT INTO agent_templates (id, name, description, category, system_prompt, model, config, install_count, rating) VALUES
         ('at-001','客服助手','智能客服对话助手，自动回答用户常见问题，支持多轮对话','客服','你是一个专业的客服助手。请用友好、耐心的语气回答用户的问题。如果无法回答，请引导用户联系人工客服。回答要简洁明了，避免过于冗长。','glm-4-flash','{"temperature":0.7,"max_tokens":2000}',128,4.5),
         ('at-002','代码助手','编程辅助助手，支持代码生成、调试、重构和解释','开发','你是一个专业的编程助手。请帮助用户编写、调试和优化代码。回答时请提供完整的代码示例，并解释关键逻辑。支持 Python、JavaScript、TypeScript、Java 等主流语言。','glm-4-flash','{"temperature":0.3,"max_tokens":4000}',256,4.8),
         ('at-003','文档写作助手','帮助用户撰写、编辑和优化各类文档','写作','你是一个专业的文档写作助手。请帮助用户撰写、编辑和优化各类文档，包括技术文档、报告、邮件等。注意文档的结构清晰、语言规范、逻辑严谨。','glm-4-flash','{"temperature":0.5,"max_tokens":3000}',96,4.3),
         ('at-004','数据分析助手','帮助用户进行数据分析和可视化建议','数据','你是一个专业的数据分析助手。请帮助用户分析数据、生成SQL查询、提供可视化建议和数据洞察。回答时请提供具体的分析步骤和结论。','glm-4-flash','{"temperature":0.4,"max_tokens":3000}',64,4.2),
         ('at-005','翻译助手','多语言翻译助手，支持中英日韩等主流语言互译','翻译','你是一个专业的翻译助手。请准确翻译用户提供的文本，保持原文的语义和语气。如果检测到专业术语，请提供准确的翻译并附注原文。支持中文、英文、日文、韩文等语言互译。','glm-4-flash','{"temperature":0.3,"max_tokens":2000}',192,4.6)`,
      );
      console.log('[Marketplace] Agent 模板种子数据已插入');
    }
  } catch (err) {
    console.error('[Marketplace] Agent 种子数据插入失败:', (err as Error).message);
  }

  try {
    const wfCount = await query<{ count: string }>('SELECT COUNT(*) as count FROM workflow_templates');
    if (parseInt(wfCount.rows[0]?.count ?? '0', 10) === 0) {
      await execute(
        `INSERT INTO workflow_templates (id, name, description, category, graph, install_count, rating) VALUES
         ('wt-001','RAG问答流程','基于知识库的检索增强生成问答工作流','知识库','{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"retriever_1","type":"retriever","config":{"top_k":5}},{"id":"llm_1","type":"llm","config":{"prompt":"基于以下参考内容回答用户问题：\\\\n\\\\n{chunks}\\\\n\\\\n问题：{query}"}},{"id":"output_1","type":"output","config":{}}],"edges":[{"source":"input_1","target":"retriever_1"},{"source":"retriever_1","target":"llm_1"},{"source":"llm_1","target":"output_1"}]}',88,4.4),
         ('wt-002','内容审核流程','自动审核用户输入内容，检测违规信息','安全','{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"llm_check","type":"llm","config":{"prompt":"请审核以下内容是否包含违规信息（暴力、色情、政治敏感等）：\\\\n{query}\\\\n\\\\n请回复：合规/不合规，并说明原因。"}},{"id":"condition_1","type":"condition","config":{"expression":"result === \\'合规\\'"}},{"id":"output_pass","type":"output","config":{"label":"通过"}},{"id":"output_block","type":"output","config":{"label":"拦截"}}],"edges":[{"source":"input_1","target":"llm_check"},{"source":"llm_check","target":"condition_1"},{"source":"condition_1","target":"output_pass","condition":"result === true"},{"source":"condition_1","target":"output_block","condition":"result === false"}]}',56,4.1),
         ('wt-003','多步推理流程','复杂问题的分步推理工作流','推理','{"nodes":[{"id":"input_1","type":"input","config":{}},{"id":"llm_decompose","type":"llm","config":{"prompt":"请将以下复杂问题分解为多个子问题：\\\\n{query}"}},{"id":"llm_solve","type":"llm","config":{"prompt":"请逐步解决以下子问题，给出详细推理过程：\\\\n{content}"}},{"id":"llm_summary","type":"llm","config":{"prompt":"请综合以下推理结果，给出最终答案：\\\\n{content}"}},{"id":"output_1","type":"output","config":{}}],"edges":[{"source":"input_1","target":"llm_decompose"},{"source":"llm_decompose","target":"llm_solve"},{"source":"llm_solve","target":"llm_summary"},{"source":"llm_summary","target":"output_1"}]}',42,4.3)`,
      );
      console.log('[Marketplace] Workflow 模板种子数据已插入');
    }
  } catch (err) {
    console.error('[Marketplace] Workflow 种子数据插入失败:', (err as Error).message);
  }
  seeded = true;
}

router.get('/agents', async (req: AuthRequest, res: Response) => {
  await ensureMarketplaceSeed();
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;

  const [dataRes, countRes] = await Promise.all([
    query<IAgentTemplate>(
      'SELECT * FROM agent_templates ORDER BY install_count DESC LIMIT ? OFFSET ?',
      [pageSize, offset],
    ),
    query<{ count: string }>('SELECT COUNT(*) as count FROM agent_templates'),
  ]);

  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  success(res, { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } });
});

router.get('/workflows', async (req: AuthRequest, res: Response) => {
  await ensureMarketplaceSeed();
  const { page, pageSize } = parsePagination(req.query);
  const offset = (page - 1) * pageSize;

  const [dataRes, countRes] = await Promise.all([
    query<IWorkflowTemplate>(
      'SELECT * FROM workflow_templates ORDER BY install_count DESC LIMIT ? OFFSET ?',
      [pageSize, offset],
    ),
    query<{ count: string }>('SELECT COUNT(*) as count FROM workflow_templates'),
  ]);

  const total = parseInt(countRes.rows[0]?.count ?? '0', 10);
  success(res, { data: dataRes.rows, pagination: { page, page_size: pageSize, total, total_pages: Math.ceil(total / pageSize) } });
});

router.get('/agents/:id', async (req: AuthRequest, res: Response) => {
  const result = await query<IAgentTemplate>(
    'SELECT * FROM agent_templates WHERE id = ?',
    [req.params.id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
    return;
  }
  success(res, result.rows[0]);
});

router.get('/workflows/:id', async (req: AuthRequest, res: Response) => {
  const result = await query<IWorkflowTemplate>(
    'SELECT * FROM workflow_templates WHERE id = ?',
    [req.params.id],
  );
  if (!result.rows[0]) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
    return;
  }
  success(res, result.rows[0]);
});

router.post('/install', validate(installSchema), async (req: AuthRequest, res: Response) => {
  const { template_id, template_type } = req.body as { template_id: string; template_type: string };

  if (template_type === 'agent') {
    const tpl = await query<IAgentTemplate>('SELECT * FROM agent_templates WHERE id = ?', [template_id]);
    if (!tpl.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
      return;
    }
    const agentId = uuidv4();
    await execute(
      `INSERT INTO agents (id, organization_id, name, description, system_prompt, model, temperature, max_tokens, max_iterations, tools, knowledge_bases, memory_enabled, safety_enabled, config)
       VALUES (?, ?, ?, ?, ?, ?, 0.7, 4000, 5, '[]', '[]', false, false, ?)`,
      [agentId, req.user!.organization_id, tpl.rows[0].name, tpl.rows[0].description, tpl.rows[0].system_prompt, tpl.rows[0].model, JSON.stringify(tpl.rows[0].config)],
    );
    await execute('UPDATE agent_templates SET install_count = install_count + 1 WHERE id = ?', [template_id]);
    created(res, { id: agentId, name: tpl.rows[0].name }, 'Agent模板安装成功');
  } else {
    const tpl = await query<IWorkflowTemplate>('SELECT * FROM workflow_templates WHERE id = ?', [template_id]);
    if (!tpl.rows[0]) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', detail: '模板不存在' } });
      return;
    }
    const wfId = uuidv4();
    await execute(
      `INSERT INTO workflows (id, organization_id, name, description, graph, max_tokens, max_steps)
       VALUES (?, ?, ?, ?, ?, 8000, 20)`,
      [wfId, req.user!.organization_id, tpl.rows[0].name, tpl.rows[0].description, JSON.stringify(tpl.rows[0].graph)],
    );
    await execute('UPDATE workflow_templates SET install_count = install_count + 1 WHERE id = ?', [template_id]);
    created(res, { id: wfId, name: tpl.rows[0].name }, 'Workflow模板安装成功');
  }
});

export default router;
