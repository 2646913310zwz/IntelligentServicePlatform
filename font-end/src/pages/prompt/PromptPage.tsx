import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPromptTemplates, createPromptTemplate, updatePromptTemplate, deletePromptTemplate } from '../../api/prompt';
import type { PromptTemplate } from '../../types';
import { Card, Button, Typography, Modal, Form, Input, Tag, Table, message, Spin, Empty, Popconfirm, Result } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  PlusOutlined,
  EditOutlined,
  FileTextOutlined,
  HistoryOutlined,
  DeleteOutlined,
} from '@ant-design/icons';

const { Text, Title, Paragraph } = Typography;
const { TextArea } = Input;

export default function PromptPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<PromptTemplate | null>(null);
  const [form] = Form.useForm();
  const queryClient = useQueryClient();

  const { data: templates, isLoading, error, refetch } = useQuery({
    queryKey: ['prompt-templates'],
    queryFn: () => getPromptTemplates(),
  });

  const createMutation = useMutation({
    mutationFn: createPromptTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompt-templates'] });
      message.success('模板创建成功');
      setShowCreate(false);
      form.resetFields();
      setEditingTemplate(null);
    },
    onError: () => {
      message.error('创建失败');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: string; name: string; content: string }) =>
      updatePromptTemplate(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompt-templates'] });
      message.success('模板更新成功');
      setShowCreate(false);
      form.resetFields();
      setEditingTemplate(null);
    },
    onError: () => {
      message.error('更新失败');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deletePromptTemplate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prompt-templates'] });
      message.success('删除成功');
    },
    onError: () => {
      message.error('删除失败');
    },
  });

  const handleSubmit = () => {
    form.validateFields().then((values) => {
      if (editingTemplate) {
        updateMutation.mutate({ id: editingTemplate.id, name: values.name, content: values.content });
      } else {
        createMutation.mutate(values);
      }
    });
  };

  const columns = [
    {
      title: '模板名称',
      dataIndex: 'name',
      key: 'name',
      render: (_text: string, record: PromptTemplate) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
            <FileTextOutlined className="text-primary-600 text-lg" />
          </div>
          <div>
            <Text strong>{record.name}</Text>
            <div>
              <Tag color="blue" className="mt-1">
                <HistoryOutlined /> v{record.version}
              </Tag>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '内容预览',
      dataIndex: 'content',
      key: 'content',
      ellipsis: true,
      render: (text: string) => (
        <Paragraph ellipsis={{ rows: 2 }} className="mb-0">
          {text}
        </Paragraph>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_text: string, record: PromptTemplate) => (
        <div className="flex gap-2">
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingTemplate(record);
              form.setFieldsValue(record);
              setShowCreate(true);
            }}
          >
            编辑
          </Button>
          <Popconfirm title="确定删除此模板？" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">Prompt 管理</Title>
          <Text type="secondary">Prompt 版本管理、A/B 测试、模板渲染</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => {
            setEditingTemplate(null);
            form.resetFields();
            setShowCreate(true);
          }}
          size="large"
        >
          创建模板
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spin size="large" description="加载模板列表中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载模板列表失败" />
      ) : (
        <Card>
          {!templates?.data || templates.data.length === 0 ? (
            <Empty description="暂无模板，点击「创建模板」开始" />
          ) : (
            <Table
              columns={columns}
              dataSource={templates.data}
              rowKey="id"
              pagination={{ pageSize: 10 }}
            />
          )}
        </Card>
      )}

      <Modal
        title={
          <div className="flex items-center gap-2">
            <FileTextOutlined className="text-primary-600" />
            <span>{editingTemplate ? '编辑模板' : '创建模板'}</span>
          </div>
        }
        open={showCreate}
        onCancel={() => {
          setShowCreate(false);
          form.resetFields();
          setEditingTemplate(null);
        }}
        onOk={handleSubmit}
        okText={editingTemplate ? '更新' : '创建'}
        cancelText="取消"
        width={700}
        confirmLoading={createMutation.isPending || updateMutation.isPending}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form form={form} layout="vertical" className="py-4">
          <Form.Item
            label="模板名称"
            name="name"
            rules={[{ required: true, message: '请输入模板名称' }]}
          >
            <Input placeholder="请输入模板名称" />
          </Form.Item>
          <Form.Item
            label="模板内容"
            name="content"
            rules={[{ required: true, message: '请输入模板内容' }]}
          >
            <TextArea rows={8} placeholder="请输入 Prompt 模板内容" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
