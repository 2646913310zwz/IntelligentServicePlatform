import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getAgentTemplates, getWorkflowTemplates, installTemplate } from '../../api/workflow';
import {
  Card,
  Button,
  Tabs,
  Tag,
  Typography,
  message,
  Spin,
  Empty,
  Result,
} from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  DownloadOutlined,
  StarOutlined,
  RobotOutlined,
  BranchesOutlined,
} from '@ant-design/icons';
import type { AgentTemplate, WorkflowTemplate } from '../../types';

const { Text, Title, Paragraph } = Typography;

export default function MarketplacePage() {
  const [installing, setInstalling] = useState<string | null>(null);

  const { data: agents, isLoading: loadingAgents, error: agentError, refetch: agentRefetch } = useQuery({
    queryKey: ['marketplace-agents'],
    queryFn: () => getAgentTemplates(),
  });

  const { data: workflows, isLoading: loadingWorkflows, error: wfError, refetch: wfRefetch } = useQuery({
    queryKey: ['marketplace-workflows'],
    queryFn: () => getWorkflowTemplates(),
  });

  const handleInstall = async (id: string, type: 'agent' | 'workflow') => {
    setInstalling(id);
    try {
      await installTemplate(id, type);
      message.success('安装成功！');
    } catch {
      message.error('安装失败');
    } finally {
      setInstalling(null);
    }
  };

  const agentItems = (agents?.data || []).map((tpl: AgentTemplate) => (
    <Card key={tpl.id} hoverable>
      <div className="flex flex-col h-full">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-14 h-14 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
            <RobotOutlined className="text-primary-600 text-2xl" />
          </div>
          <div className="flex-1 min-w-0">
            <Title level={5} className="!mb-1">{tpl.name}</Title>
            <div className="flex items-center gap-2">
              <Tag color="blue">{tpl.category}</Tag>
              <Tag>{tpl.model}</Tag>
            </div>
          </div>
        </div>

        <Paragraph
          ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
          className="mb-4 text-sm text-gray-600 flex-1"
        >
          {tpl.description || tpl.system_prompt.slice(0, 150) + '...'}
        </Paragraph>

        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
          <div className="flex items-center gap-4">
            <Text type="secondary">
              <StarOutlined className="text-amber-500 mr-1" />
              {tpl.rating}
            </Text>
            <Text type="secondary">
              <DownloadOutlined className="mr-1" />
              {tpl.install_count}
            </Text>
          </div>
          <Button
            type="primary"
            size="small"
            loading={installing === tpl.id}
            onClick={() => handleInstall(tpl.id, 'agent')}
          >
            一键安装
          </Button>
        </div>
      </div>
    </Card>
  ));

  const workflowItems = (workflows?.data || []).map((tpl: WorkflowTemplate) => (
    <Card key={tpl.id} hoverable>
      <div className="flex flex-col h-full">
        <div className="flex items-start gap-4 mb-4">
          <div className="w-14 h-14 rounded-xl bg-cyan-100 flex items-center justify-center flex-shrink-0">
            <BranchesOutlined className="text-cyan-600 text-2xl" />
          </div>
          <div className="flex-1 min-w-0">
            <Title level={5} className="!mb-1">{tpl.name}</Title>
            <div className="flex items-center gap-2">
              <Tag color="cyan">{tpl.category}</Tag>
              <Tag>{tpl.graph?.nodes?.length || 0} 节点</Tag>
            </div>
          </div>
        </div>

        <Paragraph
          ellipsis={{ rows: 3, expandable: true, symbol: '展开' }}
          className="mb-4 text-sm text-gray-600 flex-1"
        >
          {tpl.description || '无描述'}
        </Paragraph>

        <div className="flex items-center justify-between pt-4 border-t border-gray-200">
          <div className="flex items-center gap-4">
            <Text type="secondary">
              <StarOutlined className="text-amber-500 mr-1" />
              {tpl.rating}
            </Text>
            <Text type="secondary">
              <DownloadOutlined className="mr-1" />
              {tpl.install_count}
            </Text>
          </div>
          <Button
            type="primary"
            size="small"
            loading={installing === tpl.id}
            onClick={() => handleInstall(tpl.id, 'workflow')}
          >
            一键安装
          </Button>
        </div>
      </div>
    </Card>
  ));

  const tabItems = [
    {
      key: 'agents',
      label: (
        <span>
          <RobotOutlined />
          Agent 模板
        </span>
      ),
      children: loadingAgents ? (
        <div className="flex items-center justify-center min-h-[calc(100vh-280px)]">
          <Spin size="large" />
        </div>
      ) : agentError ? (
        <div className="flex items-center justify-center min-h-[calc(100vh-280px)]">
          <ErrorDisplay error={agentError as Error} refetch={agentRefetch} title="加载 Agent 模板失败" />
        </div>
      ) : agentItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agentItems}
        </div>
      ) : (
        <Empty description="暂无 Agent 模板" className="py-12" />
      ),
    },
    {
      key: 'workflows',
      label: (
        <span>
          <BranchesOutlined />
          Workflow 模板
        </span>
      ),
      children: loadingWorkflows ? (
        <div className="flex items-center justify-center min-h-[calc(100vh-280px)]">
          <Spin size="large" />
        </div>
      ) : wfError ? (
        <div className="flex items-center justify-center min-h-[calc(100vh-280px)]">
          <ErrorDisplay error={wfError as Error} refetch={wfRefetch} title="加载 Workflow 模板失败" />
        </div>
      ) : workflowItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workflowItems}
        </div>
      ) : (
        <Empty description="暂无 Workflow 模板" className="py-12" />
      ),
    },
  ];

  return (
    <div className="h-full">
      <div className="mb-6">
        <Title level={3} className="!m-0">AI 应用市场</Title>
        <Text type="secondary">浏览和安装 AI Agent 和 Workflow 模板</Text>
      </div>

      <Card>
        <Tabs defaultActiveKey="agents" items={tabItems} size="large" />
      </Card>
    </div>
  );
}
