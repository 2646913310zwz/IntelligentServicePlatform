import { useQuery } from '@tanstack/react-query';
import { getCostSummary, getUserQuota, getCostLogs } from '../../api/cost';
import { Card, Typography, Spin, Empty, Table } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  DollarOutlined,
  FallOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;

export default function CostPage() {
  const { data: summary, isLoading: loadingSummary, error: sumError, refetch: sumRefetch } = useQuery({
    queryKey: ['cost-summary'],
    queryFn: getCostSummary,
  });

  const { data: quota, isLoading: loadingQuota, error: quotaError, refetch: quotaRefetch } = useQuery({
    queryKey: ['user-quota'],
    queryFn: getUserQuota,
  });

  const { data: logsData, error: logsError, refetch: logsRefetch } = useQuery({
    queryKey: ['cost-logs'],
    queryFn: () => getCostLogs(1, 20),
  });

  const statCards = [
    {
      title: '近30天费用',
      value: summary ? `$${Number(summary.total_cost).toFixed(2)}` : '--',
      icon: <DollarOutlined className="text-2xl text-primary-600" />,
      bgColor: 'bg-primary-50',
    },
    {
      title: '近30天Token',
      value: summary ? summary.total_tokens.toLocaleString() : '--',
      icon: <FallOutlined className="text-2xl text-green-600" />,
      bgColor: 'bg-green-50',
    },
    {
      title: 'Token 使用 / 限额',
      value: quota ? `${quota.monthly_used.toLocaleString()} / ${quota.monthly_limit.toLocaleString()}` : '--',
      icon: <ExclamationCircleOutlined className="text-2xl text-orange-600" />,
      bgColor: 'bg-orange-50',
    },
  ];

  const columns = [
    {
      title: '模型',
      dataIndex: 'model',
      key: 'model',
    },
    {
      title: 'Prompt Tokens',
      dataIndex: 'prompt_tokens',
      key: 'prompt_tokens',
      render: (v: number) => v.toLocaleString(),
    },
    {
      title: 'Completion Tokens',
      dataIndex: 'completion_tokens',
      key: 'completion_tokens',
      render: (v: number) => v.toLocaleString(),
    },
    {
      title: '总Tokens',
      dataIndex: 'total_tokens',
      key: 'total_tokens',
      render: (v: number) => v.toLocaleString(),
    },
    {
      title: '费用',
      dataIndex: 'cost',
      key: 'cost',
      render: (v: number) => `$${Number(v).toFixed(4)}`,
    },
    {
      title: '资源类型',
      dataIndex: 'resource_type',
      key: 'resource_type',
    },
    {
      title: '时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (v: string) => {
        const d = new Date(v);
        if (isNaN(d.getTime())) return v;
        const pad = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      },
    },
  ];

  return (
    <div className="h-full">
      <div className="mb-6">
        <Title level={3} className="!m-0">费用控制</Title>
        <Text type="secondary">Token 预算控制、Workflow 成本统计、用户级消费限制</Text>
      </div>

      {loadingSummary || loadingQuota ? (
        <div className="flex items-center justify-center py-12">
          <Spin size="large" description="加载费用数据中..." />
        </div>
      ) : sumError || quotaError || logsError ? (
        <ErrorDisplay error={(sumError || quotaError || logsError) as Error} refetch={() => { sumRefetch(); quotaRefetch(); logsRefetch(); }} title="加载费用数据失败" />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            {statCards.map((stat) => (
              <Card key={stat.title} hoverable>
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-xl ${stat.bgColor} flex items-center justify-center`}>
                    {stat.icon}
                  </div>
                  <div>
                    <div className="text-2xl font-bold">{stat.value}</div>
                    <Text type="secondary">{stat.title}</Text>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card title="费用明细">
            <Table
              columns={columns}
              dataSource={logsData?.data ?? []}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              locale={{ emptyText: <Empty description="暂无费用记录" /> }}
            />
          </Card>
        </>
      )}
    </div>
  );
}
