import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ReactFlow, Controls, Background, MiniMap, useNodesState, useEdgesState, addEdge,
  type Node, type Edge, type Connection,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getWorkflows, createWorkflow, deleteWorkflow, updateWorkflow, executeWorkflow, getWorkflowExecutions } from '../../api/workflow';
import {
  Card,
  Button,
  Input,
  Modal,
  message,
  Empty,
  Spin,
  Tag,
  Tooltip,
  Popconfirm,
  Typography,
  Divider,
  InputNumber,
} from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  PlusOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  BranchesOutlined,
  SaveOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import type { Workflow, WorkflowNode, WorkflowEdge } from '../../types';
import { WORKFLOW_NODE_TYPES } from '../../constants/workflow';

const { Text, Title } = Typography;

export default function WorkflowPage() {
  const queryClient = useQueryClient();
  const [selectedWf, setSelectedWf] = useState<Workflow | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [execResult, setExecResult] = useState<string>('');
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [configNode, setConfigNode] = useState<Node | null>(null);
  const [showRunInput, setShowRunInput] = useState(false);
  const [runInput, setRunInput] = useState('{"query": ""}');

  const { data: workflows, isLoading, error, refetch } = useQuery({
    queryKey: ['workflows'],
    queryFn: () => getWorkflows(),
  });

  const { data: history } = useQuery({
    queryKey: ['workflow-history', selectedWf?.id],
    queryFn: () => getWorkflowExecutions(selectedWf!.id),
    enabled: !!selectedWf,
  });

  const addWf = useMutation({
    mutationFn: () => createWorkflow({
      name: newName,
      graph: { nodes: [], edges: [] },
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      setShowCreate(false);
      setNewName('');
      message.success('工作流创建成功');
    },
    onError: () => {
      message.error('工作流创建失败');
    },
  });

  const removeWf = useMutation({
    mutationFn: deleteWorkflow,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workflows'] });
      if (selectedWf) {
        setSelectedWf(null);
      }
      message.success('工作流已删除');
    },
    onError: () => {
      message.error('工作流删除失败');
    },
  });

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const onNodeClick: NodeMouseHandler = useCallback((_event, node) => {
    setConfigNode(node);
  }, []);

  const selectWorkflow = (wf: Workflow) => {
    setSelectedWf(wf);
    setExecResult('');
    setConfigNode(null);

    const flowNodes: Node[] = (wf.graph.nodes || []).map((n) => ({
      id: n.id,
      type: 'default',
      position: n.position,
      data: { label: n.label, config: (n as unknown as Record<string, unknown>).config || n.config || {} },
      style: {
        background: WORKFLOW_NODE_TYPES.find((nt) => nt.type === n.type)?.color + '20' || '#f1f5f9',
        border: `2px solid ${WORKFLOW_NODE_TYPES.find((nt) => nt.type === n.type)?.color || '#94a3b8'}`,
        borderRadius: 8,
        padding: '8px 16px',
        fontSize: 13,
        fontWeight: 600,
      },
    }));

    const flowEdges: Edge[] = (wf.graph.edges || []).map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: e.label || e.condition,
      animated: true,
    }));

    setNodes(flowNodes);
    setEdges(flowEdges);
  };

  const addNodeToCanvas = useCallback(
    (type: WorkflowNode['type']) => {
      const nt = WORKFLOW_NODE_TYPES.find((n) => n.type === type)!;
      const timestamp = Date.now();
      const id = `${String(type)}_${timestamp}`;
      // 各类型默认配置
      const defaultConfigs: Record<string, Record<string, unknown>> = {
        llm: { prompt: '请回答以下问题：{{context}}' },
        retriever: { knowledge_base_ids: '', top_k: 5 },
        tool: { tool_name: '', params: {} },
        condition: { expression: '' },
      };
      const newNode: Node = {
        id,
        type: 'default',
        position: { x: 100 + ((nodes.length * 137) % 300), y: 100 + ((nodes.length * 71) % 300) },
        data: { label: nt.label, config: defaultConfigs[type] || {} },
        style: {
          background: nt.color + '20',
          border: `2px solid ${nt.color}`,
          borderRadius: 8,
          padding: '8px 16px',
          fontSize: 13,
          fontWeight: 600,
        },
      };
      setNodes((nds) => [...nds, newNode]);
    },
    [nodes.length, setNodes],
  );

  const saveWorkflow = async () => {
    if (!selectedWf) return;

    const graphNodes: WorkflowNode[] = nodes.map((n) => ({
      id: n.id,
      type: (n.id.split('_')[0] as WorkflowNode['type']) || 'llm',
      label: String(n.data?.label || ''),
      config: (n.data?.config as Record<string, unknown>) || {},
      position: n.position,
    }));

    const graphEdges: WorkflowEdge[] = edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      label: typeof e.label === 'string' ? e.label : undefined,
    }));

    await updateWorkflow(selectedWf.id, {
      graph: { nodes: graphNodes, edges: graphEdges },
    });
    queryClient.invalidateQueries({ queryKey: ['workflows'] });
    message.success('工作流已保存');
  };

  const openRunInput = () => {
    if (!selectedWf) return;
    setRunInput('{"query": ""}');
    setShowRunInput(true);
  };

  const runWf = async () => {
    if (!selectedWf) return;
    setShowRunInput(false);
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(runInput) as Record<string, unknown>;
    } catch {
      message.error('输入参数 JSON 格式不正确');
      return;
    }
    try {
      const result = await executeWorkflow(selectedWf.id, input!);
      setExecResult(JSON.stringify(result, null, 2));
      message.success('工作流执行成功');
    } catch {
      setExecResult('执行失败');
      message.error('工作流执行失败');
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">Workflow Studio</Title>
          <Text type="secondary">可视化编排AI工作流</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setShowCreate(true)}
          size="large"
        >
          创建工作流
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Spin size="large" description="加载工作流中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载工作流失败" />
      ) : (
        <div className="flex gap-6 flex-1">
        {/* Left sidebar - Workflow list */}
        <div className="w-72 flex-shrink-0">
          <Card
            className="h-full"
            styles={{ body: { padding: '12px', height: '100%', overflow: 'auto' } }}
          >
            <div className="space-y-3">
              {workflows?.data?.map((wf) => (
                <Card
                  key={wf.id}
                  hoverable
                  className={`cursor-pointer transition-all ${
                    selectedWf?.id === wf.id
                      ? 'border-primary-500 bg-primary-50'
                      : 'border-gray-200'
                  }`}
                  onClick={() => selectWorkflow(wf)}
                  size="small"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
                        <BranchesOutlined className="text-primary-600 text-lg" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Text strong className="block truncate">{wf.name}</Text>
                        <div className="mt-1">
                          <Tag
                            color={
                              wf.status === 'active'
                                ? 'green'
                                : wf.status === 'draft'
                                ? 'orange'
                                : 'default'
                            }
                          >
                            {wf.status === 'draft' ? '草稿' : wf.status === 'active' ? '已发布' : '已归档'}
                          </Tag>
                        </div>
                      </div>
                    </div>
                    <Popconfirm
                      title="确定删除此工作流？"
                      description="删除后无法恢复"
                      onConfirm={(e) => {
                        e?.stopPropagation();
                        removeWf.mutate(wf.id);
                      }}
                    >
                      <Button
                        type="text"
                        danger
                        size="small"
                        icon={<DeleteOutlined />}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </Popconfirm>
                  </div>
                </Card>
              ))}

              {(!workflows?.data || workflows.data.length === 0) && (
                <Empty
                  description="暂无工作流"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  className="py-8"
                />
              )}
            </div>
          </Card>
        </div>

        {/* Right content - Workflow editor */}
        <div className="flex-1">
          {selectedWf ? (
            <Card className="h-full" styles={{ body: { height: '100%', overflow: 'hidden' } }}>
              <div className="flex flex-col h-full">
                {/* Toolbar */}
                <div className="flex gap-2 items-center flex-wrap mb-4 pb-4 border-b border-gray-200">
                  <Text strong className="mr-2">添加节点:</Text>
                  {WORKFLOW_NODE_TYPES.map((nt) => (
                    <Tooltip key={nt.type} title={`添加${nt.label}节点`}>
                      <Button
                        size="small"
                        onClick={() => addNodeToCanvas(nt.type)}
                        style={{
                          borderColor: nt.color,
                          color: nt.color,
                        }}
                      >
                        {nt.icon} {nt.label}
                      </Button>
                    </Tooltip>
                  ))}
                  <div className="flex-1" />
                  <Button
                    icon={<SaveOutlined />}
                    onClick={saveWorkflow}
                    size="small"
                  >
                    保存
                  </Button>
                  <Button
                    type="primary"
                    icon={<PlayCircleOutlined />}
                    onClick={openRunInput}
                    size="small"
                  >
                    执行
                  </Button>
                </div>

                {/* Canvas */}
                <div className="flex-1 border border-gray-200 rounded-lg overflow-hidden">
                  <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onNodeClick={onNodeClick}
                    fitView
                  >
                    <Controls />
                    <Background />
                    <MiniMap />
                  </ReactFlow>
                </div>

                {/* Execution result */}
                {execResult && (
                  <div className="mt-4">
                    <Divider className="my-3">
                      <Text type="secondary">执行结果</Text>
                    </Divider>
                    <Card
                      size="small"
                      className="bg-gray-50 max-h-48 overflow-auto"
                    >
                      <pre className="text-xs font-mono whitespace-pre-wrap">
                        {execResult}
                      </pre>
                    </Card>
                  </div>
                )}
                {history?.data && history.data.length > 0 && (
                  <div className="mt-4">
                    <Divider className="my-3">
                      <Text type="secondary" className="text-xs">执行历史</Text>
                    </Divider>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {history.data.slice(0, 5).map((h) => (
                        <div key={h.id} className="flex items-center justify-between text-xs px-3 py-2 bg-gray-50 rounded">
                          <span className={h.status === 'completed' ? 'text-green-600' : h.status === 'failed' ? 'text-red-600' : 'text-gray-500'}>
                            {h.status === 'completed' ? '✅' : h.status === 'failed' ? '❌' : '⏳'} {h.status || 'pending'}
                          </span>
                          <Text type="secondary">{new Date(h.created_at).toLocaleString('zh-CN')}</Text>
                          {h.total_tokens > 0 && <Text type="secondary">{h.total_tokens} tokens</Text>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          ) : (
            <Card className="h-full flex items-center justify-center">
              <Empty
                description="选择一个工作流开始编辑"
                className="py-20"
              >
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setShowCreate(true)}
                >
                  创建工作流
                </Button>
              </Empty>
            </Card>
          )}
        </div>
      </div>
      )}

      {/* Node config modal */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <SettingOutlined />
            <span>配置节点: {String(configNode?.data?.label || '')}</span>
          </div>
        }
        open={!!configNode}
        onCancel={() => setConfigNode(null)}
        onOk={() => {
          // 更新节点 data.config
          setNodes((nds) => nds.map((n) => (n.id === configNode?.id ? configNode : n)));
          setConfigNode(null);
          message.success('配置已更新，请点击保存让配置生效');
        }}
        okText="确定"
        width={520}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        {configNode && (
          <div className="py-4 space-y-4">
            <div>
              <Text type="secondary">类型：{WORKFLOW_NODE_TYPES.find((nt) => nt.type === (configNode.id.split('_')[0]))?.label || '未知'}</Text>
            </div>

            {/* 标签 */}
            <div>
              <div style={{ marginBottom: 4, fontWeight: 500 }}>节点标签</div>
              <Input
                value={String(configNode.data?.label || '')}
                onChange={(e) => {
                  setConfigNode({
                    ...configNode,
                    data: { ...configNode.data, label: e.target.value },
                  });
                }}
              />
            </div>

            {/* LLM 配置 */}
            {configNode.id.startsWith('llm') && (
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500 }}>Prompt 模板</div>
                <Input.TextArea
                  rows={4}
                  value={String((configNode.data?.config as Record<string, unknown>)?.prompt || '')}
                  onChange={(e) => {
                    setConfigNode({
                      ...configNode,
                      data: {
                        ...configNode.data,
                        config: { ...((configNode.data?.config as Record<string, unknown>) || {}), prompt: e.target.value },
                      },
                    });
                  }}
                  placeholder="请回答以下问题：{{context}}"
                />
                <Text type="secondary" className="text-xs">使用 {'{{context}}'} 引用上游节点的输出</Text>
              </div>
            )}

            {/* 检索配置 */}
            {configNode.id.startsWith('retriever') && (
              <>
                <div>
                  <div style={{ marginBottom: 4, fontWeight: 500 }}>知识库 ID（逗号分隔）</div>
                  <Input
                    value={String((configNode.data?.config as Record<string, unknown>)?.knowledge_base_ids || '')}
                    onChange={(e) => {
                      setConfigNode({
                        ...configNode,
                        data: {
                          ...configNode.data,
                          config: { ...((configNode.data?.config as Record<string, unknown>) || {}), knowledge_base_ids: e.target.value },
                        },
                      });
                    }}
                    placeholder="kb-id-1, kb-id-2"
                  />
                </div>
                <div>
                  <div style={{ marginBottom: 4, fontWeight: 500 }}>返回数量 (top_k)</div>
                  <InputNumber
                    min={1}
                    max={20}
                    value={Number((configNode.data?.config as Record<string, unknown>)?.top_k || 5)}
                    onChange={(v) => {
                      setConfigNode({
                        ...configNode,
                        data: {
                          ...configNode.data,
                          config: { ...((configNode.data?.config as Record<string, unknown>) || {}), top_k: v },
                        },
                      });
                    }}
                    style={{ width: '100%' }}
                  />
                </div>
              </>
            )}

            {/* 工具配置 */}
            {configNode.id.startsWith('tool') && (
              <>
                <div>
                  <div style={{ marginBottom: 4, fontWeight: 500 }}>工具名称</div>
                  <Input
                    value={String((configNode.data?.config as Record<string, unknown>)?.tool_name || '')}
                    onChange={(e) => {
                      setConfigNode({
                        ...configNode,
                        data: {
                          ...configNode.data,
                          config: { ...((configNode.data?.config as Record<string, unknown>) || {}), tool_name: e.target.value },
                        },
                      });
                    }}
                    placeholder="tool_name"
                  />
                </div>
                <div>
                  <div style={{ marginBottom: 4, fontWeight: 500 }}>工具参数 (JSON)</div>
                  <Input.TextArea
                    rows={3}
                    value={JSON.stringify((configNode.data?.config as Record<string, unknown>)?.params || {}, null, 2)}
                    onChange={(e) => {
                      try {
                        const parsed = JSON.parse(e.target.value);
                        setConfigNode({
                          ...configNode,
                          data: {
                            ...configNode.data,
                            config: { ...((configNode.data?.config as Record<string, unknown>) || {}), params: parsed },
                          },
                        });
                      } catch { /* ignore invalid JSON */ }
                    }}
                    placeholder='{"key": "value"}'
                  />
                </div>
              </>
            )}

            {/* 条件配置 */}
            {configNode.id.startsWith('condition') && (
              <div>
                <div style={{ marginBottom: 4, fontWeight: 500 }}>条件表达式</div>
                <Input
                  value={String((configNode.data?.config as Record<string, unknown>)?.expression || '')}
                  onChange={(e) => {
                    setConfigNode({
                      ...configNode,
                      data: {
                        ...configNode.data,
                        config: { ...((configNode.data?.config as Record<string, unknown>) || {}), expression: e.target.value },
                      },
                    });
                  }}
                  placeholder="context.score > 80"
                />
                <Text type="secondary" className="text-xs">使用 context.xxx 引用上游节点输出的字段</Text>
              </div>
            )}

            {/* 输入/输出节点无配置 */}
            {(configNode.id.startsWith('input') || configNode.id.startsWith('output')) && (
              <Text type="secondary">此节点无需配置</Text>
            )}
          </div>
        )}
      </Modal>

      {/* Run input modal */}
      <Modal
        title="执行工作流"
        open={showRunInput}
        onCancel={() => setShowRunInput(false)}
        onOk={runWf}
        okText="执行"
        width={520}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <div className="py-4">
          <div style={{ marginBottom: 8, color: '#666', fontSize: 13 }}>
            输入 JSON 参数，将作为工作流初始 context：
          </div>
          <Input.TextArea
            value={runInput}
            onChange={(e) => setRunInput(e.target.value)}
            rows={6}
            placeholder='{"query": "你的问题"}'
            style={{ fontFamily: 'monospace', fontSize: 13 }}
          />
        </div>
      </Modal>

      {/* Create workflow modal */}
      <Modal
        title={
          <div className="flex items-center gap-2">
            <BranchesOutlined className="text-primary-600" />
            <span>创建工作流</span>
          </div>
        }
        open={showCreate}
        onCancel={() => setShowCreate(false)}
        onOk={() => addWf.mutate()}
        okText="创建"
        cancelText="取消"
        okButtonProps={{ disabled: !newName.trim() }}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <div className="py-4">
          <div className="mb-2">
            <Text strong>工作流名称</Text>
            <span className="text-red-500 ml-1">*</span>
          </div>
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="请输入工作流名称"
            allowClear
            onPressEnter={() => addWf.mutate()}
          />
        </div>
      </Modal>
    </div>
  );
}
