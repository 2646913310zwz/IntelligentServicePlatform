import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAgents, createAgent, deleteAgent, executeAgentStream, updateAgent } from '../../api/agent';
import { getPromptTemplates } from '../../api/prompt';
import { getKnowledgeBases } from '../../api/knowledge';
import { getTools } from '../../api/tools';
import {
  PlusOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  RobotOutlined,
  StopOutlined,
  FileTextOutlined,
  EditOutlined,
} from '@ant-design/icons';
import {
  Card,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tag,
  Space,
  Typography,
  Empty,
  Spin,
  message,
  Popconfirm,
  Row,
  Col,
  Tooltip,
  Result,
} from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import type { Agent } from '../../types';
import { getStatusColor, getStatusLabel } from '../../utils/status';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function AgentPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [form] = Form.useForm();
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [outputs, setOutputs] = useState<Record<string, string>>({});
  const [queryInput, setQueryInput] = useState<Record<string, string>>({});

  const { data: agents, isLoading, error, refetch } = useQuery({
    queryKey: ['agents'],
    queryFn: () => getAgents(),
  });

  const { data: promptTemplates } = useQuery({
    queryKey: ['prompt-templates'],
    queryFn: () => getPromptTemplates(),
  });

  const { data: knowledgeBases } = useQuery({
    queryKey: ['knowledge-bases'],
    queryFn: () => getKnowledgeBases(1, 999),
  });

  const { data: tools } = useQuery({
    queryKey: ['tools-all'],
    queryFn: () => getTools(1, 999),
  });

  const addAgent = useMutation({
    mutationFn: () => {
      const values = form.getFieldsValue();
      return editingAgent ? updateAgent(editingAgent.id, values) : createAgent(values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      setShowCreate(false);
      setEditingAgent(null);
      form.resetFields();
      message.success(editingAgent ? '智能体已更新' : '智能体创建成功');
    },
  });

  const removeAgent = useMutation({
    mutationFn: deleteAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      message.success('智能体已删除');
    },
  });

  const runAgent = (agent: Agent) => {
    const q = queryInput[agent.id] || '你好，请介绍一下你自己';
    setRunning((prev) => ({ ...prev, [agent.id]: true }));
    setOutputs((prev) => ({ ...prev, [agent.id]: '' }));

    const controller = executeAgentStream(
      agent.id,
      q,
      (event) => {
        if (event.type === 'connected') {
          setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + '🔗 已连接\n' }));
        } else if (event.type === 'thinking') {
          setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + `🤔 ${event.content}\n` }));
        } else if (event.type === 'answer') {
          setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + `📝 ${event.content}\n` }));
        } else if (event.type === 'answer_chunk') {
          setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + String(event.content) }));
        } else if (event.type === 'step') {
          setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + `✅ ${(event.content as Record<string, unknown>).detail}\n` }));
        }
      },
      () => setRunning((prev) => ({ ...prev, [agent.id]: false })),
      (err) => {
        setOutputs((prev) => ({ ...prev, [agent.id]: `❌ 错误: ${err}` }));
        setRunning((prev) => ({ ...prev, [agent.id]: false }));
      },
    );

    const timeout = setTimeout(() => {
      controller.abort();
      setRunning((prev) => ({ ...prev, [agent.id]: false }));
      setOutputs((prev) => ({ ...prev, [agent.id]: (prev[agent.id] || '') + '\n⏱️ 执行超时，已自动停止' }));
    }, 60000);

    return { controller, timeout };
  };

  const handleStatusChange = async (agent: Agent, status: string) => {
    await updateAgent(agent.id, { status });
    queryClient.invalidateQueries({ queryKey: ['agents'] });
    message.success('状态已更新');
  };

  const openEdit = (agent: Agent) => {
    setEditingAgent(agent);
    const kbIds = Array.isArray(agent.knowledge_bases) ? agent.knowledge_bases : [];
    const toolIds = Array.isArray(agent.tools) ? agent.tools : [];
    form.setFieldsValue({
      name: agent.name,
      model: agent.model,
      system_prompt: agent.system_prompt,
      description: agent.description,
      knowledge_bases: kbIds,
      tools: toolIds,
    });
    setShowCreate(true);
  };

  const kbOptions = (knowledgeBases?.data ?? []).map((kb) => ({
    value: kb.id,
    label: `${kb.name}${kb.description ? ` (${kb.description.slice(0, 20)})` : ''}`,
  }));

  const toolOptions = (tools?.data ?? []).map((t) => ({
    value: t.id,
    label: `${t.display_name || t.name} [${t.tool_type ?? 'tool'}]`,
  }));

  return (
    <div className="p-6 max-w-7xl mx-auto min-h-[calc(100vh-144px)]">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={4} className="!mb-1">智能体管理</Title>
          <Text type="secondary">创建和管理您的 AI 智能体</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => { setEditingAgent(null); form.resetFields(); setShowCreate(true); }}
          size="large"
        >
          创建智能体
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Spin size="large" description="加载中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载智能体失败" />
      ) : !agents?.data || agents.data.length === 0 ? (
        <Empty description="暂无智能体，点击「创建智能体」开始" className="mt-12">
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingAgent(null); form.resetFields(); setShowCreate(true); }}>
            创建智能体
          </Button>
        </Empty>
      ) : (
        <Row gutter={[24, 24]}>
          {agents.data.map((agent: Agent) => (
            <Col xs={24} lg={12} xl={8} key={agent.id}>
              <Card
                hoverable
                className="h-full"
                title={
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                      <RobotOutlined className="text-primary-600 text-lg" />
                    </div>
                    <div>
                      <Text strong>{agent.name}</Text>
                      <div>
                        <Tag color={getStatusColor(agent.status)}>{getStatusLabel(agent.status)}</Tag>
                        <Tag>{agent.model}</Tag>
                        {Array.isArray(agent.knowledge_bases) && agent.knowledge_bases.length > 0 && (
                          <Tag color="green">{agent.knowledge_bases.length} 知识库</Tag>
                        )}
                        {Array.isArray(agent.tools) && agent.tools.length > 0 && (
                          <Tag color="blue">{agent.tools.length} 工具</Tag>
                        )}
                      </div>
                    </div>
                  </div>
                }
                extra={
                  <Space>
                    <Select
                      size="small"
                      value={agent.status}
                      onChange={(value) => handleStatusChange(agent, value)}
                      className="w-[100px]"
                      options={[
                        { value: 'draft', label: '草稿' },
                        { value: 'active', label: '已激活' },
                        { value: 'archived', label: '已归档' },
                      ]}
                    />
                    <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEdit(agent)} />
                    <Popconfirm title="确定删除此智能体？" onConfirm={() => removeAgent.mutate(agent.id)}>
                      <Button type="text" danger icon={<DeleteOutlined />} size="small" />
                    </Popconfirm>
                  </Space>
                }
              >
                <Paragraph ellipsis={{ rows: 2 }} type="secondary" className="mb-4">
                  {agent.description || agent.system_prompt}
                </Paragraph>

                <div className="flex gap-2 mb-3">
                  <Input
                    size="small"
                    value={queryInput[agent.id] || ''}
                    onChange={(e) => setQueryInput((prev) => ({ ...prev, [agent.id]: e.target.value }))}
                    placeholder="输入问题测试智能体..."
                    className="flex-1"
                  />
                  <Tooltip title={agent.status !== 'active' ? '请先激活智能体' : ''}>
                    <Button
                      type="primary"
                      size="small"
                      icon={running[agent.id] ? <StopOutlined /> : <PlayCircleOutlined />}
                      onClick={() => runAgent(agent)}
                      disabled={running[agent.id] || agent.status !== 'active'}
                      loading={running[agent.id]}
                    >
                      {running[agent.id] ? '运行中' : '测试'}
                    </Button>
                  </Tooltip>
                </div>

                {outputs[agent.id] && (
                  <div className="bg-gray-900 text-gray-100 p-3 rounded-lg text-xs font-mono whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {outputs[agent.id]}
                  </div>
                )}
              </Card>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title={
          <div className="flex items-center gap-2">
            <RobotOutlined className="text-primary-600" />
            <span>{editingAgent ? '编辑智能体' : '创建智能体'}</span>
          </div>
        }
        open={showCreate}
        onCancel={() => { setShowCreate(false); setEditingAgent(null); form.resetFields(); }}
        onOk={() => addAgent.mutate()}
        confirmLoading={addAgent.isPending}
        width={600}
        okText={editingAgent ? '更新' : '创建'}
        cancelText="取消"
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ model: 'glm-4-flash' }}
          requiredMark={false}
          className="py-4"
        >
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入智能体名称' }]}>
            <Input placeholder="智能体名称" />
          </Form.Item>

          <Form.Item name="description" label="描述">
            <Input placeholder="简要描述智能体能力" />
          </Form.Item>

          <Form.Item name="model" label="模型">
            <Select>
              <Select.Option value="glm-4-flash">GLM-4-Flash</Select.Option>
              <Select.Option value="glm-4-plus">GLM-4-Plus</Select.Option>
              <Select.Option value="glm-4">GLM-4</Select.Option>
              <Select.Option value="glm-4v">GLM-4V</Select.Option>
              <Select.Option value="glm-4-air">GLM-4-Air</Select.Option>
              <Select.Option value="glm-4-long">GLM-4-Long</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item name="system_prompt" label="系统提示词" rules={[{ required: true, message: '请输入系统提示词' }]}>
            <TextArea placeholder="你是一个专业的助手..." rows={4} />
          </Form.Item>

          {(promptTemplates?.data ?? []).length > 0 && (
            <Form.Item label="从模板填充">
              <div className="flex items-center gap-2">
                <FileTextOutlined className="text-gray-400" />
                <select
                  className="text-xs border border-gray-200 rounded px-2 py-1 flex-1 bg-white text-gray-600 outline-none focus:border-violet-300"
                  onChange={(e) => {
                    const tpl = (promptTemplates?.data ?? []).find((t) => t.id === e.target.value);
                    if (tpl) form.setFieldsValue({ system_prompt: tpl.content });
                  }}
                  defaultValue=""
                >
                  <option value="">选择 Prompt 模板</option>
                  {(promptTemplates?.data ?? []).map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
            </Form.Item>
          )}

          <Form.Item name="knowledge_bases" label="关联知识库">
            <Select mode="multiple" placeholder="选择要挂载的知识库" options={kbOptions} allowClear />
          </Form.Item>

          <Form.Item name="tools" label="关联工具">
            <Select mode="multiple" placeholder="选择要挂载的工具" options={toolOptions} allowClear />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
