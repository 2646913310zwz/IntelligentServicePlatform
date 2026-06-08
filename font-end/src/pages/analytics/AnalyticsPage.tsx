import { useQuery } from '@tanstack/react-query';
import { getDashboard, getDailyUsage } from '../../api/workflow';
import { Card, Spin, Typography, Result, Button } from 'antd';
import ErrorDisplay from '../../components/common/ErrorDisplay';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import {
  ThunderboltOutlined,
  DollarOutlined,
  RiseOutlined,
} from '@ant-design/icons';

const { Text, Title } = Typography;

export default function AnalyticsPage() {
  const { data: stats, isLoading, error: statsError, refetch: statsRefetch } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: getDashboard,
  });
  const { data: dailyUsage, error: dailyError, refetch: dailyRefetch } = useQuery({
    queryKey: ['analytics-daily'],
    queryFn: getDailyUsage,
  });

  const chartData = (dailyUsage || []).slice().reverse().slice(0, 30);

  const statCards = [
    {
      title: '近30天总 Token',
      value: (stats?.tokens_30d ?? 0).toLocaleString(),
      icon: <ThunderboltOutlined className="text-2xl text-primary-600" />,
      bgColor: 'bg-primary-50',
    },
    {
      title: '近30天费用',
      value: `$${(stats?.cost_30d ?? 0).toFixed(2)}`,
      icon: <DollarOutlined className="text-2xl text-green-600" />,
      bgColor: 'bg-green-50',
    },
    {
      title: '总会话数',
      value: stats?.total_sessions ?? 0,
      icon: <RiseOutlined className="text-2xl text-orange-600" />,
      bgColor: 'bg-orange-50',
    },
  ];

  return (
    <div className="p-6 min-h-[calc(100vh-144px)] flex flex-col">
      <div className="mb-6">
        <Title level={3} className="!m-0">数据分析</Title>
        <Text type="secondary">查看平台使用情况和趋势分析</Text>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center flex-1">
          <Spin size="large" description="加载数据分析中..." />
        </div>
      ) : statsError || dailyError ? (
        <ErrorDisplay error={(statsError || dailyError) as Error} refetch={() => { statsRefetch(); dailyRefetch?.(); }} title="加载分析数据失败" />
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <Title level={5}>Token 使用趋势</Title>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="tokens"
                    stroke="#7c3aed"
                    strokeWidth={2}
                    dot={false}
                    name="Token"
                  />
                </LineChart>
              </ResponsiveContainer>
            </Card>

            <Card>
              <Title level={5}>费用趋势</Title>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
                  <Tooltip formatter={(v: unknown) => typeof v === 'number' ? `$${v.toFixed(4)}` : String(v)} />
                  <Bar
                    dataKey="cost"
                    fill="#22c55e"
                    radius={[4, 4, 0, 0]}
                    name="费用"
                  />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
