import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTools, createTool, updateTool, deleteTool, executeTool } from '../../api/tools';
import {
  Card,
  Button,
  Input,
  Modal,
  message,
  Empty,
  Spin,
  Tag,
  Table,
  Tooltip,
  Popconfirm,
  Typography,
  Form,
  Select,
} from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import type { Tool } from '../../types';
import { TOOL_TYPE_CONFIG } from '../../constants/tools';

const { Text, Title } = Typography;

export default function ToolsPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [results, setResults] = useState<Record<string, string>>({});
  const [execLoading, setExecLoading] = useState<string | null>(null);
  const selectedToolType = Form.useWatch('tool_type', form);
  const [execToolId, setExecToolId] = useState<string | null>(null);
  const [execParams, setExecParams] = useState('{}');

  const { data: tools, isLoading, error, refetch } = useQuery({
    queryKey: ['tools'],
    queryFn: () => getTools(page, pageSize),
  });

  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filteredTools = (tools?.data ?? []).filter(
    (t: Tool) => !searchText || t.name.toLowerCase().includes(searchText.toLowerCase()) || (t.display_name || '').toLowerCase().includes(searchText.toLowerCase()),
  );

  const addTool = useMutation({
    mutationFn: () => {
      const values = form.getFieldsValue();
      const cfg = values.tool_type === 'http_api'
        ? { url: values.config_url, method: 'POST' }
        : {};
      if (editingToolId) {
        return updateTool(editingToolId, {
          name: values.name,
          display_name: values.display_name,
          description: values.description,
          config: cfg,
        });
      }
      return createTool({
        name: values.name,
        display_name: values.display_name,
        description: values.description,
        tool_type: values.tool_type,
        config: cfg,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tools'] });
      setShowCreate(false);
      setEditingToolId(null);
      form.resetFields();
      message.success(editingToolId ? '工具更新成功' : '工具创建成功');
    },
    onError: () => {
      message.error(editingToolId ? '工具更新失败' : '工具创建失败');
    },
  });

  const removeTool = useMutation({
    mutationFn: deleteTool,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tools'] });
      message.success('工具已删除');
    },
    onError: () => {
      message.error('工具删除失败');
    },
  });

  const runTool = (id: string) => {
    setExecToolId(id);
    setExecParams('{}');
  };

  const doExecute = async () => {
    if (!execToolId) return;
    let params: Record<string, unknown>;
    try {
      params = JSON.parse(execParams);
    } catch {
      message.error('参数 JSON 格式不正确');
      return;
    }
    setExecLoading(execToolId);
    setExecToolId(null);
    try {
      const res = await executeTool(execToolId, params);
      setResults((prev) => ({ ...prev, [execToolId]: JSON.stringify(res, null, 2) }));
      message.success('工具执行成功');
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message
        || (err as { message?: string })?.message
        || '工具执行失败';
      setResults((prev) => ({ ...prev, [execToolId]: `执行失败: ${errorMsg}` }));
      message.error(errorMsg);
    } finally {
      setExecLoading(null);
    }
  };

  const columns = [
    {
      title: '工具名称',
      dataIndex: 'display_name',
      key: 'display_name',
      render: (_text: string, record: Tool) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
            <ToolOutlined className="text-primary-600 text-lg" />
          </div>
          <div>
            <Text strong>{record.display_name}</Text>
            <div>
              <Text type="secondary" className="text-xs">{record.name}</Text>
            </div>
          </div>
        </div>
      ),
    },
    {
      title: '类型',
      dataIndex: 'tool_type',
      key: 'tool_type',
      render: (type: string) => {
        const config = TOOL_TYPE_CONFIG[type] || TOOL_TYPE_CONFIG.custom;
        return (
          <Tag color={config.color} icon={config.icon}>
            {config.label}
          </Tag>
        );
      },
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
      render: (text: string) => text || '-',
    },
    {
      title: '状态',
      dataIndex: 'enabled',
      key: 'enabled',
      render: (enabled: boolean) => (
        <Tag color={enabled ? 'green' : 'red'}>
          {enabled ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      render: (_text: string, record: Tool) => (
        <div className="flex gap-2">
          <Tooltip title="编辑">
            <Button
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingToolId(record.id);
                form.setFieldsValue({
                  name: record.name,
                  display_name: record.display_name,
                  description: record.description,
                  tool_type: record.tool_type,
                  config_url: (record.config as Record<string, string>)?.url || '',
                });
                setShowCreate(true);
              }}
            />
          </Tooltip>
          <Tooltip title="测试执行">
            <Button
              size="small"
              icon={<PlayCircleOutlined />}
              onClick={() => runTool(record.id)}
              loading={execLoading === record.id}
            />
          </Tooltip>
          <Popconfirm
            title="确定删除此工具？"
            description="删除后无法恢复"
            onConfirm={() => removeTool.mutate(record.id)}
          >
            <Button
              size="small"
              danger
              icon={<DeleteOutlined />}
            />
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <Title level={3} className="!m-0">工具管理</Title>
          <Text type="secondary">管理和配置外部工具集成</Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setShowCreate(true)}
          size="large"
        >
          创建工具
        </Button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Spin size="large" description="加载工具列表中..." />
        </div>
      ) : error ? (
        <ErrorDisplay error={error as Error} refetch={refetch} title="加载工具列表失败" />
      ) : (
        <Card>
          {tools?.data && tools.data.length > 0 ? (
            <>
            <Input.Search
              placeholder="搜索工具名称..."
              allowClear
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              className="mb-4 max-w-md"
            />
            <Table
              columns={columns}
              dataSource={filteredTools}
              rowKey="id"
              pagination={{
                current: page,
                pageSize,
                total: tools?.pagination?.total ?? filteredTools.length,
                onChange: (p, ps) => { setPage(p); setPageSize(ps); },
                showSizeChanger: true,
                pageSizeOptions: ['10', '20', '50'],
              }}
            />
            </>
          ) : (
            <Empty description="暂无工具" className="py-12">
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setShowCreate(true)}>
                创建第一个工具
              </Button>
            </Empty>
          )}

          {Object.keys(results).length > 0 && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <Title level={5}>执行结果</Title>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(results).map(([toolId, result]) => (
                  <Card key={toolId} size="small" className="bg-gray-50">
                    <pre className="text-xs font-mono overflow-auto max-h-32 whitespace-pre-wrap">
                      {result}
                    </pre>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal
        title={
          <div className="flex items-center gap-2">
            <ToolOutlined className="text-primary-600" />
            <span>{editingToolId ? '编辑工具' : '创建工具'}</span>
          </div>
        }
        open={showCreate}
        onCancel={() => {
          setShowCreate(false);
          setEditingToolId(null);
          form.resetFields();
        }}
        onOk={() => addTool.mutate()}
        okText={editingToolId ? '更新' : '创建'}
        cancelText="取消"
        width={600}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <Form
          form={form}
          layout="vertical"
          className="py-4"
          initialValues={{ tool_type: 'http_api' }}
        >
          <Form.Item
            label="标识名 (英文)"
            name="name"
            rules={[
              { required: true, message: '请输入工具标识名' },
              { pattern: /^[a-z0-9_]+$/, message: '只能包含小写字母、数字和下划线' },
            ]}
          >
            <Input placeholder="tool_name" />
          </Form.Item>
          <Form.Item
            label="显示名称"
            name="display_name"
            rules={[{ required: true, message: '请输入显示名称' }]}
          >
            <Input placeholder="工具显示名称" />
          </Form.Item>
          <Form.Item
            label="类型"
            name="tool_type"
            rules={[{ required: true, message: '请选择工具类型' }]}
          >
            <Select>
              <Select.Option value="http_api">HTTP API</Select.Option>
              <Select.Option value="sql_query">SQL 查询</Select.Option>
              <Select.Option value="email">邮件发送</Select.Option>
              <Select.Option value="ticket">工单创建</Select.Option>
              <Select.Option value="custom">自定义</Select.Option>
            </Select>
          </Form.Item>
          {selectedToolType === 'http_api' && (
            <>
              <Form.Item
                label="API URL"
                name="config_url"
                rules={[{ required: true, message: 'HTTP API 类型必须填写 URL' }]}
              >
                <Input placeholder="https://api.example.com" />
              </Form.Item>
            </>
          )}
          {selectedToolType && selectedToolType !== 'http_api' && (
            <div style={{ padding: '12px 0', color: '#faad14', fontSize: 13 }}>
              ⚠️ 当前仅 HTTP API 类型支持真正执行，其他类型（SQL 查询/邮件/工单/自定义）暂为占位，后续版本将逐步支持。
            </div>
          )}
          <Form.Item label="描述" name="description">
            <Input.TextArea rows={3} placeholder="工具描述" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 执行参数输入弹窗 */}
      <Modal
        title="执行工具"
        open={!!execToolId}
        onCancel={() => setExecToolId(null)}
        onOk={doExecute}
        okText="执行"
        width={520}
        className="[&_.ant-modal-content]:rounded-2xl"
      >
        <div style={{ marginBottom: 12, color: '#666', fontSize: 13 }}>
          输入 JSON 参数，将作为请求体发送到目标 API：
        </div>
        <Input.TextArea
          value={execParams}
          onChange={(e) => setExecParams(e.target.value)}
          rows={8}
          placeholder={`{"model": "glm-4", "messages": [{"role": "user", "content": "你好"}]}`}
          style={{ fontFamily: 'monospace', fontSize: 13 }}
        />
      </Modal>
    </div>
  );
}
