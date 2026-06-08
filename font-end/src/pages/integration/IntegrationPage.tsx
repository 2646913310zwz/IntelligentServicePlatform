import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getIntegrations, createIntegration, updateIntegration, deleteIntegration, testIntegration } from '../../api/integration';
import { Card, Button, Typography, Tag, Modal, Form, Input, Select, message, Spin, Empty, Popconfirm } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  PlusOutlined,
  EditOutlined,
  DatabaseOutlined,
  GlobalOutlined,
  ApiOutlined,
  DeleteOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;

export default function IntegrationPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const selectedType = Form.useWatch('integration_type', form);
  const queryClient = useQueryClient();

  const { data: integrations, isLoading, error, refetch } = useQuery({
    queryKey: ['integrations'],
    queryFn: getIntegrations,
  });

  const createMutation = useMutation({
    mutationFn: (values: { name: string; integration_type: string; config?: Record<string, unknown> }) => {
      if (editingId) return updateIntegration(editingId, values);
      return createIntegration(values);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      message.success(editingId ? '集成更新成功' : '集成创建成功');
      setShowCreate(false);
      setEditingId(null);
      form.resetFields();
    },
    onError: () => {
      message.error(editingId ? '更新失败' : '创建失败');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteIntegration,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      message.success('删除成功');
    },
    onError: () => {
      message.error('删除失败');
    },
  });

  const testMutation = useMutation({
    mutationFn: testIntegration,
    onSuccess: (data) => {
      message[data.success ? 'success' : 'error'](data.message);
    },
    onError: () => {
      message.error('测试连接失败');
    },
  });

  const handleCreate = () => {
    form.validateFields().then((values) => {
      const submitData: Record<string, unknown> = {
        name: values.name,
        integration_type: values.integration_type,
      };
      // 构建 config 对象
      if (values.integration_type === 'api') {
        submitData.config = { url: values.config_url || '' };
      } else if (values.config_json) {
        try {
          submitData.config = JSON.parse(values.config_json);
        } catch { /* ignore */ }
      }
      createMutation.mutate(submitData as { name: string; integration_type: string; config?: Record<string, unknown> });
    });
  };

  const typeOptions = [
    { label: '数据库', value: 'database', icon: <DatabaseOutlined /> },
    { label: 'API', value: 'api', icon: <ApiOutlined /> },
    { label: '第三方服务', value: 'third_party', icon: <GlobalOutlined /> },
  ];

  return (
    <div className="h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">系统集成</Title>
          <Text type="secondary">数据库 / API / 第三方服务集成管理</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} size="large" onClick={() => { setEditingId(null); form.resetFields(); setShowCreate(true); }}>
          添加集成
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spin size="large" description="加载集成列表中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载集成列表失败" />
      ) : !integrations || integrations.length === 0 ? (
        <Card>
          <Empty description="暂无集成，点击「添加集成」开始" />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {integrations.map((integration) => {
            const typeInfo = typeOptions.find((t) => t.value === integration.integration_type);
            return (
              <Card key={integration.id} hoverable>
                <div className="flex flex-col h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="w-14 h-14 rounded-xl bg-primary-50 flex items-center justify-center">
                      {typeInfo?.icon ?? <ApiOutlined className="text-2xl text-primary-600" />}
                    </div>
                    <div>
                      <Title level={5} className="!mb-1">{integration.name}</Title>
                      <Text type="secondary">{typeInfo?.label ?? integration.integration_type}</Text>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-200">
                    <Tag color={integration.enabled ? 'green' : 'orange'}>
                      {integration.enabled ? '已启用' : '已禁用'}
                    </Tag>
                    <div className="flex gap-2">
                      <Button
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => {
                          setEditingId(integration.id);
                          const cfg = integration.config as Record<string, string> | undefined;
                          form.setFieldsValue({
                            name: integration.name,
                            integration_type: integration.integration_type,
                            config_url: integration.integration_type === 'api' ? (cfg?.url || '') : undefined,
                            config_json: integration.integration_type !== 'api' ? JSON.stringify(cfg || {}) : undefined,
                          });
                          setShowCreate(true);
                        }}
                      >
                        编辑
                      </Button>
                      <Button
                        size="small"
                        icon={<ThunderboltOutlined />}
                        loading={testMutation.isPending}
                        onClick={() => testMutation.mutate(integration.id)}
                      >
                        测试
                      </Button>
                      <Popconfirm title="确定删除此集成？" onConfirm={() => deleteMutation.mutate(integration.id)}>
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        title={editingId ? '编辑集成' : '添加集成'}
        open={showCreate}
        onCancel={() => {
          setShowCreate(false);
          setEditingId(null);
          form.resetFields();
        }}
        onOk={handleCreate}
        confirmLoading={createMutation.isPending}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form form={form} layout="vertical" className="py-4">
          <Form.Item
            label="集成名称"
            name="name"
            rules={[{ required: true, message: '请输入集成名称' }]}
          >
            <Input placeholder="请输入集成名称" />
          </Form.Item>
          <Form.Item
            label="集成类型"
            name="integration_type"
            rules={[{ required: true, message: '请选择集成类型' }]}
          >
            <Select placeholder="请选择集成类型">
              <Select.Option value="database">数据库</Select.Option>
              <Select.Option value="api">API</Select.Option>
              <Select.Option value="third_party">第三方服务</Select.Option>
            </Select>
          </Form.Item>
          {selectedType === 'api' && (
            <Form.Item label="API URL" name="config_url">
              <Input placeholder="https://api.example.com" />
            </Form.Item>
          )}
          {selectedType && selectedType !== 'api' && (
            <Form.Item label="Config (JSON)" name="config_json" help="可选：JSON 格式的配置信息">
              <Input.TextArea rows={3} placeholder='{"key": "value"}' />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}
