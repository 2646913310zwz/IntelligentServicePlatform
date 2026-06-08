import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getEvaluationRuns, createEvaluationRun, getFeedback, deleteEvaluationRun } from '../../api/eval';
import { Card, Button, Typography, Tag, Modal, Form, Input, Select, message, Spin, Empty, Table, Popconfirm } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  DashboardOutlined,
  LikeOutlined,
  RiseOutlined,
  PlusOutlined,
  PlayCircleOutlined,
  DeleteOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;

export default function EvalPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data: evalRuns, isLoading, error, refetch } = useQuery({
    queryKey: ['eval-runs'],
    queryFn: () => getEvaluationRuns(),
  });

  const { data: feedbackData } = useQuery({
    queryKey: ['eval-feedback'],
    queryFn: () => getFeedback(),
  });

  const createMutation = useMutation({
    mutationFn: createEvaluationRun,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eval-runs'] });
      message.success('评估运行已创建');
      setShowCreate(false);
      form.resetFields();
    },
    onError: () => {
      message.error('创建失败');
    },
  });

  const deleteEvalMutation = useMutation({
    mutationFn: deleteEvaluationRun,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['eval-runs'] });
      message.success('已删除');
    },
    onError: () => message.error('删除失败'),
  });

  const handleCreate = () => {
    form.validateFields().then((values) => {
      createMutation.mutate(values);
    });
  };

  // 从评估运行数据中计算三项指标
  const runs = evalRuns?.data ?? [];
  const completedRuns = runs.filter((r) => r.status === 'completed');

  // Answer Relevance: prompt_ab 类型的已完成评估平均分
  const relevanceRuns = completedRuns.filter((r) => r.eval_type === 'prompt_ab');
  const relevanceScore = relevanceRuns.length > 0
    ? (relevanceRuns.reduce((sum, r) => sum + ((r as { score?: number }).score ?? 0), 0) / relevanceRuns.length).toFixed(1)
    : null;

  // Task Completion Rate: agent_success 类型的已完成评估平均分
  const taskRuns = completedRuns.filter((r) => r.eval_type === 'agent_success');
  const taskScore = taskRuns.length > 0
    ? (taskRuns.reduce((sum, r) => sum + ((r as { score?: number }).score ?? 0), 0) / taskRuns.length).toFixed(1)
    : null;

  // User Satisfaction: 从 human_feedback 表中计算平均评分
  const fbList = feedbackData?.data ?? [];
  const satisfactionScore = fbList.length > 0
    ? (fbList.reduce((sum, f) => sum + (f.rating ?? 0), 0) / fbList.length).toFixed(1)
    : null;

  const metrics = [
    {
      title: 'Answer Relevance',
      description: '答案相关性',
      value: relevanceScore !== null ? `${relevanceScore}%` : '--',
      icon: <DashboardOutlined className="text-3xl text-primary-600" />,
      bgColor: 'bg-primary-50',
    },
    {
      title: 'Task Completion Rate',
      description: '任务完成率',
      value: taskScore !== null ? `${taskScore}%` : '--',
      icon: <RiseOutlined className="text-3xl text-green-600" />,
      bgColor: 'bg-green-50',
    },
    {
      title: 'User Satisfaction',
      description: '用户满意度',
      value: satisfactionScore !== null ? `${satisfactionScore}/5` : '--',
      icon: <LikeOutlined className="text-3xl text-orange-600" />,
      bgColor: 'bg-orange-50',
    },
  ];

  const columns = [
    {
      title: '评估名称',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '评估类型',
      dataIndex: 'eval_type',
      key: 'eval_type',
      render: (type: string) => {
        const typeMap: Record<string, string> = {
          prompt_ab: 'Prompt A/B',
          agent_success: 'Agent 成功率',
          rag_precision: 'RAG 命中率',
          tool_accuracy: '工具准确率',
        };
        return typeMap[type] || type;
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { color: string; text: string }> = {
          pending: { color: 'orange', text: '待运行' },
          running: { color: 'blue', text: '运行中' },
          completed: { color: 'green', text: '已完成' },
          failed: { color: 'red', text: '失败' },
        };
        const s = statusMap[status] || { color: 'default', text: status };
        return <Tag color={s.color}>{s.text}</Tag>;
      },
    },
    {
      title: '开始时间',
      dataIndex: 'started_at',
      key: 'started_at',
      render: (v: string) => {
        const d = new Date(v);
        if (isNaN(d.getTime())) return v;
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      },
    },
    {
      title: '操作',
      key: 'action',
      render: (_: string, record: { id: string }) => (
        <Popconfirm
          title="确定删除此评估记录？"
          onConfirm={() => deleteEvalMutation.mutate(record.id)}
        >
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div className="h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">评估系统</Title>
          <Text type="secondary">Prompt A/B 测试、Agent 成功率分析、RAG 命中率评估</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
          创建评估
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {metrics.map((metric) => (
          <Card key={metric.title} hoverable>
            <div className="flex flex-col items-center text-center">
                <div className={`w-16 h-16 rounded-xl ${metric.bgColor} flex items-center justify-center mb-4`}>
                  {metric.icon}
                </div>
                <div className="text-3xl font-bold mb-2">{metric.value}</div>
                <Title level={5} className="!mb-1">{metric.title}</Title>
                <Text type="secondary">{metric.description}</Text>
              </div>
          </Card>
        ))}
      </div>

      <Card title="评估运行记录" style={{ marginTop: 25 }} extra={
        <Button type="primary" icon={<PlayCircleOutlined />} onClick={() => setShowCreate(true)}>
          新建评估
        </Button>
      }>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spin size="large" description="加载评估记录中..." />
          </div>
        ) : error ? (
          <ErrorDisplay error={error as Error} refetch={refetch} title="加载评估数据失败" />
        ) : !evalRuns?.data || evalRuns.data.length === 0 ? (
          <Empty description="暂无评估记录" />
        ) : (
          <Table
            columns={columns}
            dataSource={evalRuns.data}
            rowKey="id"
            pagination={{ pageSize: 10 }}
          />
        )}
      </Card>

      <Modal
        title="创建评估"
        open={showCreate}
        onCancel={() => {
          setShowCreate(false);
          form.resetFields();
        }}
        onOk={handleCreate}
        confirmLoading={createMutation.isPending}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form form={form} layout="vertical" className="py-4">
          <Form.Item
            label="评估名称"
            name="name"
            rules={[{ required: true, message: '请输入评估名称' }]}
          >
            <Input placeholder="请输入评估名称" />
          </Form.Item>
          <Form.Item
            label="评估类型"
            name="eval_type"
            rules={[{ required: true, message: '请选择评估类型' }]}
          >
            <Select placeholder="请选择评估类型">
              <Select.Option value="prompt_ab">Prompt A/B 测试</Select.Option>
              <Select.Option value="agent_success">Agent 成功率</Select.Option>
              <Select.Option value="rag_precision">RAG 命中率</Select.Option>
              <Select.Option value="tool_accuracy">工具准确率</Select.Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
