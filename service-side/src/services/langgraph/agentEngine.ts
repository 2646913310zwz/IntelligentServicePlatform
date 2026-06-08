import { StateGraph, END, START, Annotation } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { ToolNode } from '@langchain/langgraph/prebuilt';
import { HumanMessage, AIMessage, type BaseMessage } from '@langchain/core/messages';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { config } from '../../config/index.js';
import type { IAgent, ITool } from '../../types/models.js';

const AgentStateAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (current, update) => current.concat(update),
  }),
  userQuery: Annotation<string>(),
  intermediateSteps: Annotation<unknown[]>({
    reducer: (current, update) => current.concat(update),
  }),
  finalAnswer: Annotation<string | null>(),
  nextAction: Annotation<string | null>(),
});

type AgentState = typeof AgentStateAnnotation.State;

function buildToolFromConfig(tool: ITool): DynamicStructuredTool {
  const schema: Record<string, z.ZodType> = {};
  if (tool.input_schema) {
    for (const [key, value] of Object.entries(tool.input_schema)) {
      const typeMap: Record<string, () => z.ZodType> = {
        string: () => z.string(),
        number: () => z.number(),
        boolean: () => z.boolean(),
      };
      const fn = typeMap[value as string] ?? (() => z.string());
      schema[key] = fn();
    }
  }

  return new DynamicStructuredTool({
    name: tool.name,
    description: tool.description ?? `Execute ${tool.display_name}`,
    schema: z.object(schema),
    func: async (input) => {
      if (tool.tool_type === 'http_api') {
        const url = (tool.config as Record<string, string>).url ?? '';
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(input),
        });
        return JSON.stringify(await response.json());
      }
      return JSON.stringify({ executed: true, input });
    },
  });
}

async function callModel(state: AgentState, llm: ChatOpenAI, tools: DynamicStructuredTool[]): Promise<Partial<AgentState>> {
  const modelWithTools = tools.length > 0 ? llm.bindTools(tools) : llm;
  const response = await modelWithTools.invoke(state.messages);

  const hasToolCalls = (response as AIMessage).tool_calls?.length;
  return {
    messages: [response],
    intermediateSteps: [state],
    nextAction: hasToolCalls ? 'tools' : 'end',
  };
}

export function createReActAgent(
  agentConfig: IAgent,
  tools: ITool[],
): ReturnType<typeof StateGraph.prototype.compile> {
  const llm = new ChatOpenAI({
    apiKey: config.ai.apiKey,
    model: agentConfig.model || config.ai.model,
    temperature: agentConfig.temperature,
    maxTokens: agentConfig.max_tokens,
    configuration: { baseURL: config.ai.baseUrl },
  });

  const langchainTools = tools.filter((t) => t.enabled).map(buildToolFromConfig);
  const toolNode = new ToolNode(langchainTools);

  function shouldContinue(state: AgentState): string {
    const lastMessage = state.messages[state.messages.length - 1];
    if (lastMessage && (lastMessage as AIMessage).tool_calls?.length) {
      return 'tools';
    }
    return END;
  }

  async function modelNode(state: AgentState): Promise<Partial<AgentState>> {
    return callModel(state, llm, langchainTools);
  }

  const workflow = new StateGraph(AgentStateAnnotation)
    .addNode('agent', modelNode)
    .addNode('tools', toolNode)
    .addEdge(START, 'agent')
    .addConditionalEdges('agent', shouldContinue, { tools: 'tools', [END]: END })
    .addEdge('tools', 'agent');

  return workflow.compile();
}

export async function executeAgent(
  agentConfig: IAgent,
  tools: ITool[],
  userQuery: string,
  chatHistory: BaseMessage[] = [],
): Promise<{
  messages: BaseMessage[];
  finalAnswer: string | null;
  steps: number;
}> {
  const compiled = createReActAgent(agentConfig, tools);

  const messages: BaseMessage[] = [
    new HumanMessage(userQuery),
  ];

  const initialState = {
    messages: [...chatHistory, ...messages],
    userQuery,
    intermediateSteps: [],
    finalAnswer: null,
    nextAction: null,
  };

  const result = await compiled.invoke(initialState, {
    recursionLimit: agentConfig.max_iterations ?? config.ai.maxSteps,
  });

  const lastMessage = result.messages?.[result.messages.length - 1];
  const finalAnswer = lastMessage && lastMessage instanceof AIMessage
    ? typeof lastMessage.content === 'string'
      ? lastMessage.content
      : JSON.stringify(lastMessage.content)
    : null;

  const steps = result.intermediateSteps?.length ?? 0;

  return {
    messages: result.messages ?? [],
    finalAnswer,
    steps,
  };
}

export async function* executeAgentStream(
  agentConfig: IAgent,
  tools: ITool[],
  userQuery: string,
  chatHistory: BaseMessage[] = [],
): AsyncGenerator<{ type: string; content: unknown }, { messages: BaseMessage[]; finalAnswer: string | null; steps: number }> {
  const compiled = createReActAgent(agentConfig, tools);

  const initialState = {
    messages: [...chatHistory, new HumanMessage(userQuery)],
    userQuery,
    intermediateSteps: [],
    finalAnswer: null,
    nextAction: null,
  };

  let stepCount = 0;
  const allMessages: BaseMessage[] = [];
  let answerBuffer = '';

  // 使用 LangGraph 的 streamEvents（v2），支持 token 级别的流式输出
  const stream = compiled.streamEvents(initialState, {
    version: 'v2',
    recursionLimit: agentConfig.max_iterations ?? config.ai.maxSteps,
  });

  for await (const event of stream) {
    const eventType = event.event as string;

    // LLM 流式输出 token
    if (eventType === 'on_chat_model_stream') {
      const chunk = event.data?.chunk as AIMessage | undefined;
      if (chunk?.content) {
        const token = typeof chunk.content === 'string' ? chunk.content : '';
        if (token) {
          answerBuffer += token;
          yield { type: 'answer_chunk', content: token };
        }
      }
      if (chunk?.tool_calls?.length) {
        // 有工具调用，reset answer buffer
        if (answerBuffer) {
          answerBuffer = '';
        }
      }
    }

    // 节点执行结束
    if (eventType === 'on_chain_end' && event.name) {
      const nodeName = event.name;
      if (nodeName === 'agent' || nodeName === 'tools') {
        stepCount++;
      }
    }

    // 工具调用开始
    if (eventType === 'on_tool_start') {
      yield { type: 'thinking', content: `调用工具: ${event.name}` };
    }

    // 收集最终消息（从 on_chain_end 的 output 中）
    if (eventType === 'on_chain_end') {
      const output = event.data?.output as Record<string, unknown> | undefined;
      if (output?.messages) {
        const msgs = output.messages as BaseMessage[];
        // 只保留最新的消息
        for (const msg of msgs) {
          if (!allMessages.find((m) => m === msg)) {
            allMessages.push(msg);
          }
        }
      }
    }
  }

  const lastMsg = allMessages[allMessages.length - 1];
  const finalAnswer = answerBuffer || (
    lastMsg instanceof AIMessage
      ? typeof lastMsg.content === 'string'
        ? lastMsg.content
        : JSON.stringify(lastMsg.content)
      : null
  );

  return {
    messages: allMessages,
    finalAnswer,
    steps: stepCount,
  };
}
