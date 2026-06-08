import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSafetyRules, createSafetyRule, deleteSafetyRule, updateSafetyRule } from '../../api/safety';
import { Card, Button, Typography, Tag, Modal, Form, Input, Select, message, Spin, Empty, Popconfirm, Switch, Result } from 'antd';import {
  SafetyCertificateOutlined,
  LockOutlined,
  FilterOutlined,
  KeyOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
} from '@ant-design/icons';

import ErrorDisplay from '../../components/common/ErrorDisplay';

const { Text, Title } = Typography;

export default function SafetyPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [form] = Form.useForm();
  const [editingId, setEditingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: rules, isLoading, error, refetch } = useQuery({
    queryKey: ['safety-rules'],
    queryFn: getSafetyRules,
  });

  const createMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => {
      const { _isEdit, ...data } = values;
      return _isEdit && editingId ? updateSafetyRule(editingId, data) : createSafetyRule(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-rules'] });
      message.success(editingId ? '安全规则更新成功' : '安全规则创建成功');
      setShowCreate(false);
      setEditingId(null);
      form.resetFields();
    },
    onError: () => {
      message.error(editingId ? '更新失败' : '创建失败');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteSafetyRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-rules'] });
      message.success('删除成功');
    },
    onError: () => {
      message.error('删除失败');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => updateSafetyRule(id, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['safety-rules'] });
    },
    onError: () => {
      message.error('更新失败');
    },
  });

  const handleCreate = () => {
    form.validateFields().then((values) => {
      if (editingId) {
        createMutation.mutate({ ...values, _isEdit: true });
      } else {
        createMutation.mutate(values);
      }
    });
  };

  const safetyFeatures = [
    {
      title: '注入防护',
      description: '检测恶意 Prompt 注入',
      icon: <SafetyCertificateOutlined className="text-3xl text-red-500" />,
      type: 'prompt_injection',
    },
    {
      title: '数据脱敏',
      description: '身份证/手机号等脱敏',
      icon: <LockOutlined className="text-3xl text-orange-500" />,
      type: 'pii',
    },
    {
      title: '内容过滤',
      description: '违规内容自动拦截',
      icon: <FilterOutlined className="text-3xl text-green-500" />,
      type: 'content_filter',
    },
    {
      title: '工具权限',
      description: 'Agent → 权限校验 → 执行',
      icon: <KeyOutlined className="text-3xl text-primary-600" />,
      type: 'tool_permission',
    },
  ];

  const ruleTypeMap: Record<string, string> = {
    prompt_injection: '注入防护',
    pii: '数据脱敏',
    content_filter: '内容过滤',
    tool_permission: '工具权限',
  };

  const actionMap: Record<string, { color: string; text: string }> = {
    block: { color: 'red', text: '拦截' },
    warn: { color: 'orange', text: '警告' },
    log: { color: 'blue', text: '记录' },
    mask: { color: 'green', text: '脱敏' },
  };

  return (
    <div className="h-full">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">安全防护</Title>
          <Text type="secondary">Prompt 注入防护、PII 数据脱敏、内容过滤、工具权限控制</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
          添加规则
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        {safetyFeatures.map((feature) => {
          const featureRules = rules?.filter((r) => r.rule_type === feature.type) || [];
          const isActive = featureRules.some((r) => r.enabled);
          return (
            <Card key={feature.title} hoverable>
              <div className="flex flex-col items-center text-center">
                <div className="mb-4">{feature.icon}</div>
                <Title level={5} className="!mb-2">
                  {feature.title}
                </Title>
                <Text type="secondary" className="mb-4">
                  {feature.description}
                </Text>
                <Tag color={isActive ? 'green' : 'default'}>
                  {isActive ? '已激活' : '未配置'}
                </Tag>
              </div>
            </Card>
          );
        })}
      </div>

      <Card title="安全规则列表" extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
          添加规则
        </Button>
      }>
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spin size="large" description="加载安全规则中..." />
          </div>
        ) : error ? (
          <ErrorDisplay error={error as Error} refetch={refetch} title="加载安全规则失败" />
        ) : !rules || rules.length === 0 ? (
          <Empty description="暂无安全规则" />
        ) : (
          <div className="space-y-4">
            {rules.map((rule) => {
              const actionInfo = actionMap[rule.action] || { color: 'default', text: rule.action };
              return (
                <div key={rule.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Tag color="blue">{ruleTypeMap[rule.rule_type] || rule.rule_type}</Tag>
                      <Tag color={actionInfo.color}>{actionInfo.text}</Tag>
                    </div>
                    {rule.pattern && <Text type="secondary">规则: {rule.pattern}</Text>}
                  </div>
                  <div className="flex items-center gap-4">
                    <Switch checked={rule.enabled} onChange={(checked) => toggleMutation.mutate({ id: rule.id, enabled: checked })} />
                    <Button type="text" size="small" icon={<EditOutlined />} onClick={() => { setEditingId(rule.id); form.setFieldsValue({ name: rule.name, rule_type: rule.rule_type, pattern: rule.pattern, action: rule.action }); setShowCreate(true); }} />
                    <Popconfirm title="确定删除此规则？" onConfirm={() => deleteMutation.mutate(rule.id)}>
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal
        title={editingId ? '编辑安全规则' : '添加安全规则'}
        open={showCreate}
        onCancel={() => {
          setShowCreate(false);
          setEditingId(null);
          form.resetFields();
        }}
        onOk={handleCreate}
        okText={editingId ? '更新' : '创建'}
        confirmLoading={createMutation.isPending}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form form={form} layout="vertical" className="py-4">
          <Form.Item
            label="规则类型"
            name="rule_type"
            rules={[{ required: true, message: '请选择规则类型' }]}
          >
            <Select placeholder="请选择规则类型">
              <Select.Option value="prompt_injection">注入防护</Select.Option>
              <Select.Option value="pii">数据脱敏</Select.Option>
              <Select.Option value="content_filter">内容过滤</Select.Option>
              <Select.Option value="tool_permission">工具权限</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="规则模式"
            name="pattern"
          >
            <Input placeholder="请输入规则匹配模式（可选）" />
          </Form.Item>
          <Form.Item
            label="执行动作"
            name="action"
            rules={[{ required: true, message: '请选择执行动作' }]}
            initialValue="block"
          >
            <Select>
              <Select.Option value="block">拦截</Select.Option>
              <Select.Option value="warn">警告</Select.Option>
              <Select.Option value="log">记录</Select.Option>
              <Select.Option value="mask">脱敏</Select.Option>
            </Select>
          </Form.Item>
          <Form.Item
            label="启用状态"
            name="enabled"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
