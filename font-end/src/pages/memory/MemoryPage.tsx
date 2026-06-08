import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getMemories, createMemory, deleteMemory, searchMemories, updateMemory } from '../../api/memory';
import type { UserMemory } from '../../types';
import { Card, Button, Typography, Tag, Modal, Form, Select, message, Spin, Empty, Popconfirm, Input as AntInput, Result } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  ClockCircleOutlined,
  DatabaseOutlined,
  ProjectOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  SearchOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;
const { TextArea } = AntInput;

export default function MemoryPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: memories, isLoading, error, refetch } = useQuery({
    queryKey: ['memories'],
    queryFn: () => getMemories(),
  });

  const { data: searchResults } = useQuery({
    queryKey: ['memory-search', searchQuery],
    queryFn: () => searchMemories(searchQuery),
    enabled: searchQuery.length > 0,
  });

  const createMutation = useMutation({
    mutationFn: (values: { memory_type: string; content: string; importance?: number }) =>
      editingId ? updateMemory(editingId, values) : createMemory(values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      message.success(editingId ? '记忆更新成功' : '记忆创建成功');
      setShowCreate(false);
      setEditingId(null);
      form.resetFields();
    },
    onError: () => {
      message.error('创建失败');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMemory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memories'] });
      message.success('删除成功');
    },
    onError: () => {
      message.error('删除失败');
    },
  });

  const handleCreate = () => {
    form.validateFields().then((values) => {
      createMutation.mutate(values);
    });
  };

  const memoryTypes = [
    {
      title: '短期记忆',
      description: '基于 Redis 的会话记忆',
      icon: <ClockCircleOutlined className="text-2xl text-primary-600" />,
      bgColor: 'bg-primary-50',
      type: 'preference',
    },
    {
      title: '长期记忆',
      description: '持久化数据库记忆',
      icon: <DatabaseOutlined className="text-2xl text-green-600" />,
      bgColor: 'bg-green-50',
      type: 'fact',
    },
    {
      title: '知识图谱',
      description: '记忆关系网络',
      icon: <ProjectOutlined className="text-2xl text-orange-600" />,
      bgColor: 'bg-orange-50',
      type: 'summary',
    },
  ];

  const displayData = searchQuery ? searchResults : memories?.data;

  return (
    <div className="h-full">
      <div className="mb-6">
        <Title level={3} className="!m-0">记忆管理</Title>
        <Text type="secondary">管理用户短期记忆、长期记忆和知识图谱记忆</Text>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {memoryTypes.map((memory) => (
          <Card key={memory.title} hoverable>
            <div className="flex flex-col h-full">
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-14 h-14 rounded-xl ${memory.bgColor} flex items-center justify-center`}>
                  {memory.icon}
                </div>
                <div>
                  <Title level={5} className="!m-0">{memory.title}</Title>
                  <Text type="secondary">{memory.description}</Text>
                </div>
              </div>
              <Button type="primary" block onClick={() => {
                form.setFieldsValue({ memory_type: memory.type });
                setShowCreate(true);
              }}>
                添加记忆
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Card title="记忆列表" extra={
        <div className="flex gap-2">
          <AntInput
            placeholder="搜索记忆..."
            prefix={<SearchOutlined />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-[200px]"
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
            添加记忆
          </Button>
        </div>
      }>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spin size="large" description="加载记忆数据中..." />
          </div>
        ) : error ? (
          <ErrorDisplay error={error as Error} refetch={refetch} title="加载记忆失败" />
        ) : !displayData || displayData.length === 0 ? (
          <Empty description={searchQuery ? '未找到相关记忆' : '暂无记忆数据'} />
        ) : (
          <div className="space-y-4">
            {(displayData as UserMemory[]).map((memory) => (
              <div key={memory.id} className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <Tag color="blue">{memory.memory_type}</Tag>
                    <Text type="secondary">重要性: {memory.importance}/10</Text>
                  </div>
                  <Text>{memory.content}</Text>
                </div>
                <div className="flex gap-1">
                <Button type="text" size="small" icon={<EditOutlined />} onClick={() => { setEditingId(memory.id); form.setFieldsValue({ memory_type: memory.memory_type, content: memory.content, importance: memory.importance }); setShowCreate(true); }} />
                <Popconfirm title="确定删除此记忆？" onConfirm={() => deleteMutation.mutate(memory.id)}>
                  <Button size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal
        title={editingId ? '编辑记忆' : '添加记忆'}
        okText={editingId ? '更新' : '创建'}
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
            label="记忆类型"
            name="memory_type"
            rules={[{ required: true, message: '请选择记忆类型' }]}
          >
            <Select placeholder="请选择记忆类型">
              <Select.Option value="preference">偏好记忆</Select.Option>
              <Select.Option value="fact">事实记忆</Select.Option>
              <Select.Option value="summary">摘要记忆</Select.Option>
              <Select.Option value="episode">事件记忆</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="记忆内容"
            name="content"
            rules={[{ required: true, message: '请输入记忆内容' }]}
          >
            <TextArea rows={4} placeholder="请输入记忆内容" />
          </Form.Item>
          <Form.Item
            label="重要性"
            name="importance"
            initialValue={5}
          >
            <Select>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => (
                <Select.Option key={v} value={v}>{v}</Select.Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
