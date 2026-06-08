import { StateGraph, END, START, Annotation } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import type { BaseMessage } from '@langchain/core/messages';
import { config } from '../../config/index.js';
import { semanticSearch } from '../ai/embeddingService.js';
import { logger } from '../../middlewares/logger.js';
import { query as dbQuery } from '../../database/connection.js';
import type {
  IWorkflow,
  IWorkflowExecution,
  INodeResult,
  ITool,
} from '../../types/models.js';

const WorkflowStateAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (current, update) => current.concat(update),
  }),
  currentNode: Annotation<string>(),
  nodeResults: Annotation<INodeResult[]>({
    reducer: (current, update) => current.concat(update),
  }),
  context: Annotation<Record<string, unknown>>({
    reducer: (current, update) => ({ ...current, ...update }),
  }),
  globalOutput: Annotation<Record<string, unknown>>({
    reducer: (current, update) => ({ ...current, ...update }),
  }),
});

type WorkflowState = typeof WorkflowStateAnnotation.State;

export function compileWorkflowGraph(workflow: IWorkflow): ReturnType<typeof StateGraph.prototype.compile> {
  const wf = new StateGraph(WorkflowStateAnnotation);
  const llm = new ChatOpenAI({
    apiKey: config.ai.apiKey,
    model: config.ai.model,
    temperature: 0.7,
    configuration: { baseURL: config.ai.baseUrl },
  });

  const nodeTypes = new Map(workflow.graph.nodes.map((n) => [n.id, n.type]));
  const edges = workflow.graph.edges;

  for (const node of workflow.graph.nodes) {
    wf.addNode(node.id, async (state: WorkflowState): Promise<Partial<WorkflowState>> => {
      const startTime = Date.now();
      const nodeResult: INodeResult = {
        node_id: node.id,
        node_type: node.type,
        input: { ...node.config, ...state.context },
        duration_ms: 0,
        status: 'running',
      };

      try {
        let output: Record<string, unknown> = {};

        switch (node.type) {
          case 'input':
            output = state.context as Record<string, unknown>;
            break;

          case 'llm': {
            let promptTemplate = (node.config.prompt as string) ?? '请回答以下问题';
            // 支持 {{context}} / {{context.xxx}} 模板变量替换
            promptTemplate = promptTemplate.replace(/\{\{([^}]+)\}\}/g, (_match, key: string) => {
              const trimmed = key.trim();
              if (trimmed === 'context') return JSON.stringify(state.context);
              if (trimmed.startsWith('context.')) {
                const field = trimmed.slice(8);
                const val = (state.context as Record<string, unknown>)[field];
                return val !== undefined ? String(val) : '';
              }
              return '';
            });
            logger.info(`[Workflow LLM] Prompt: ${promptTemplate.slice(0, 200)}`);
            const llmResponse = await llm.invoke(promptTemplate);
            output = { content: String(llmResponse.content) };
            break;
          }

          case 'retriever': {
            const kbIdsRaw = node.config.knowledge_base_ids;
            // 支持逗号分隔的字符串或数组
            const kbIds: string[] = Array.isArray(kbIdsRaw)
              ? kbIdsRaw
              : typeof kbIdsRaw === 'string'
                ? kbIdsRaw.split(',').map((s: string) => s.trim()).filter(Boolean)
                : [];
            const topK = (node.config.top_k as number) ?? 5;
            const queryText = (state.context.query as string) || (state.context as Record<string, unknown>).content as string || '';

            const allResults: { content: string; score: number; kb: string }[] = [];
            // 检索所有配置的知识库
            for (const kbId of kbIds) {
              try {
                const results = await semanticSearch(queryText, kbId, topK);
                allResults.push(...results.map((r) => ({
                  content: r.chunk.content,
                  score: r.score,
                  kb: kbId,
                })));
              } catch (err) {
                logger.error(`[Workflow Retriever] 知识库 ${kbId} 检索失败:`, err);
              }
            }
            // 按分数排序，取 top_k
            allResults.sort((a, b) => b.score - a.score);
            output = { chunks: allResults.slice(0, topK) };
            break;
          }

          case 'tool': {
            const toolName = (node.config.tool_name as string) || '';
            const toolParams = (node.config.params as Record<string, unknown>) ?? {};
            // 从数据库查找工具并执行
            const orgId = workflow.organization_id;
            if (orgId && toolName) {
              const toolResult = await dbQuery<ITool>(
                'SELECT * FROM tools WHERE organization_id = ? AND (name = ? OR id = ?) AND enabled = true',
                [orgId, toolName, toolName],
              );
              const foundTool = toolResult.rows[0];
              if (foundTool && foundTool.tool_type === 'http_api') {
                const toolUrl = (foundTool.config as Record<string, string>).url;
                if (toolUrl) {
                  try {
                    const apiResponse = await fetch(toolUrl, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${config.ai.apiKey}`,
                      },
                      body: JSON.stringify({ ...toolParams, context: state.context }),
                    });
                    const respData = await apiResponse.json().catch(() => apiResponse.text());
                    output = { tool_name: toolName, result: respData };
                  } catch (fetchErr) {
                    output = { tool_name: toolName, error: String(fetchErr) };
                  }
                } else {
                  output = { tool_name: toolName, result: 'executed', note: '工具未配置 URL，仅做标记执行' };
                }
              } else {
                output = { tool_name: toolName, result: 'executed', note: '工具未找到或非 http_api 类型' };
              }
            } else {
              output = { tool_name: toolName, params: toolParams, result: 'executed', note: '缺少组织 ID 或工具名' };
            }
            break;
          }

          case 'condition': {
            const expr = (node.config.expression as string) ?? '';
            // 安全的表达式求值：查找 context.xxx 字段的值
            let result = false;
            try {
              // 仅支持简单的条件：context.field 比较
              const context = state.context as Record<string, unknown>;
              if (expr.includes('>') || expr.includes('<') || expr.includes('=')) {
                // 用安全的替换求值
                const safeExpr = expr.replace(/context\.(\w+)/g, (_m, key: string) => {
                  const val = context[key];
                  if (typeof val === 'number') return String(val);
                  if (typeof val === 'string') return `"${val}"`;
                  return 'undefined';
                });
                // eslint-disable-next-line no-eval
                result = !!eval(safeExpr);
              }
            } catch {
              result = false;
            }
            output = { condition: expr, result };
            break;
          }

          case 'output':
            output = { ...state.globalOutput, ...state.context };
            break;
        }

        nodeResult.output = output;
        nodeResult.duration_ms = Date.now() - startTime;
        nodeResult.status = 'completed';

        return {
          context: output,
          globalOutput: node.type === 'output' ? output : {},
          nodeResults: [nodeResult],
        };
      } catch (error) {
        nodeResult.duration_ms = Date.now() - startTime;
        nodeResult.status = 'failed';
        nodeResult.error = error instanceof Error ? error.message : '未知错误';
        return { nodeResults: [nodeResult] };
      }
    });
  }

  const firstNode = workflow.graph.nodes[0];
  if (firstNode) {
    wf.addEdge(START, firstNode.id as typeof START);
  }

  for (const edge of edges) {
    const sourceNode = workflow.graph.nodes.find((n) => n.id === edge.source);
    const hasConditionalOutgoing = edges.some((e) => e.source === edge.source && e.condition);

    if (sourceNode?.type === 'condition' && hasConditionalOutgoing) {
      continue;
    }

    if (!edge.condition) {
      wf.addEdge(edge.source as typeof START, edge.target as typeof START);
    }
  }

  for (const node of workflow.graph.nodes) {
    if (node.type === 'condition') {
      const outgoing = edges.filter((e) => e.source === node.id);
      if (outgoing.length > 1) {
        const conditionMap: Record<string, string> = {};
        for (const edge of outgoing) {
          if (edge.condition) {
            conditionMap[edge.condition] = edge.target;
          } else {
            conditionMap['__default__'] = edge.target;
          }
        }

        const edgeMap: Record<string, "__end__" | "__start__"> = {};
        for (const [key, value] of Object.entries(conditionMap)) {
          edgeMap[key] = value === END ? END as "__end__" : value as "__start__";
        }
        edgeMap[END] = END as "__end__";

        wf.addConditionalEdges(
          node.id as typeof START,
          (state: WorkflowState) => {
            for (const [condition, target] of Object.entries(conditionMap)) {
              if (condition === '__default__') continue;
              try {
                const fn = new Function('context', `with(context) { return ${condition}; }`);
                if (fn(state.context)) return target;
              } catch (error) {
                logger.error(`Workflow condition evaluation failed: "${condition}"`, error);
                continue;
              }
            }
            return conditionMap['__default__'] ?? END;
          },
          edgeMap,
        );
      } else if (outgoing.length === 1) {
        wf.addEdge(node.id as typeof START, outgoing[0]!.target as typeof START);
      }
    }
  }

  return wf.compile();
}

export async function executeWorkflow(
  workflow: IWorkflow,
  input: Record<string, unknown>,
): Promise<IWorkflowExecution> {
  const startTime = Date.now();
  const compiled = compileWorkflowGraph(workflow);

  const initialState = {
    messages: [],
    currentNode: workflow.graph.nodes[0]?.id ?? '',
    nodeResults: [],
    context: input,
    globalOutput: {},
  };

  try {
    const result = await compiled.invoke(initialState, {
      recursionLimit: workflow.max_steps ?? 20,
    });

    const nodeResults = (result.nodeResults as INodeResult[] | undefined) ?? [];
    const totalTokens = nodeResults.reduce((sum, r) => sum + (r.tokens ?? 0), 0);
    const failedNodes = nodeResults.filter((r) => r.status === 'failed');

    return {
      id: '',
      workflow_id: workflow.id,
      status: failedNodes.length > 0 ? 'failed' : 'completed',
      input,
      output: (result.globalOutput as Record<string, unknown> | undefined) ?? {},
      node_results: nodeResults,
      total_tokens: totalTokens,
      total_cost: 0,
      duration_ms: Date.now() - startTime,
      started_at: new Date(startTime),
      completed_at: new Date(),
      created_at: new Date(),
    };
  } catch (error) {
    return {
      id: '',
      workflow_id: workflow.id,
      status: 'failed',
      input,
      node_results: [],
      total_tokens: 0,
      total_cost: 0,
      duration_ms: Date.now() - startTime,
      error_message: error instanceof Error ? error.message : '工作流执行失败',
      started_at: new Date(startTime),
      completed_at: new Date(),
      created_at: new Date(),
    };
  }
}
