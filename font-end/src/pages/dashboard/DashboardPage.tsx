import { useQuery } from "@tanstack/react-query";
import { getDashboard, getDailyUsage } from "../../api/workflow";
import { useAuthStore } from "../../store/authStore";
import type { DashboardStats } from "../../types";
import {
  MessageOutlined,
  RobotOutlined,
  ApartmentOutlined,
  BookOutlined,
  DollarOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Card, Row, Col, Statistic, Typography, Spin, Empty } from "antd";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";

const { Title, Text } = Typography;

const statCards = [
  {
    label: "对话总数",
    getValue: (s: DashboardStats) => s.total_sessions,
    icon: <MessageOutlined />,
    color: "#6366f1",
    bgColor: "#f0f0ff",
  },
  {
    label: "总消息数",
    getValue: (s: DashboardStats) => s.total_messages,
    icon: <MessageOutlined />,
    color: "#8b5cf6",
    bgColor: "#f5f3ff",
  },
  {
    label: "智能体",
    getValue: (s: DashboardStats) => s.total_agents,
    icon: <RobotOutlined />,
    color: "#a855f7",
    bgColor: "#faf5ff",
  },
  {
    label: "工作流",
    getValue: (s: DashboardStats) => s.total_workflows,
    icon: <ApartmentOutlined />,
    color: "#06b6d4",
    bgColor: "#ecfeff",
  },
  {
    label: "知识库",
    getValue: (s: DashboardStats) => s.total_knowledge_bases,
    icon: <BookOutlined />,
    color: "#22c55e",
    bgColor: "#f0fdf4",
  },
  {
    label: "近30天费用",
    getValue: (s: DashboardStats) => s.cost_30d,
    icon: <DollarOutlined />,
    color: "#f59e0b",
    bgColor: "#fffbeb",
    prefix: "$",
    decimals: 2,
  },
  {
    label: "近30天Token",
    getValue: (s: DashboardStats) => s.tokens_30d,
    icon: <ThunderboltOutlined />,
    color: "#ef4444",
    bgColor: "#fef2f2",
    isToken: true,
  },
];

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: stats, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: getDashboard,
  });
  const { data: dailyUsage } = useQuery({
    queryKey: ["daily-usage"],
    queryFn: getDailyUsage,
  });

  // 30 天累加：只要 token 或 cost 任一 > 0，就认为有数据
  const hasTokenData =
    !!dailyUsage && dailyUsage.some((d) => Number(d.tokens) > 0);
  const hasCostData =
    !!dailyUsage && dailyUsage.some((d) => Number(d.cost) > 0);

  return (
    <div className="p-6 max-w-7xl mx-auto min-h-[calc(100vh-144px)]">
      <div className="mb-8">
        <Title level={3} className="!mb-2">
          欢迎回来，{user?.display_name}
        </Title>
        <Text type="secondary">这是您的 AI 平台运行概况</Text>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center min-h-[400px]">
          <Spin size="large" description="加载中..." />
        </div>
      ) : (
        <>
          <div className="flex gap-4 mb-6">
            {statCards.map((card) => (
              <div key={card.label} className="flex-1 min-w-0">
                <Card
                  hoverable
                  className="h-full"
                  styles={{ body: { padding: "20px" } }}
                >
                  <Statistic
                    title={
                      <div className="flex items-center gap-2 mb-2">
                        <div
                          className="w-10 h-10 rounded-lg flex items-center justify-center text-lg"
                          style={{
                            backgroundColor: card.bgColor,
                            color: card.color,
                          }}
                        >
                          {card.icon}
                        </div>
                        <span className="text-gray-600">{card.label}</span>
                      </div>
                    }
                    value={stats ? card.getValue(stats) : 0}
                    prefix={card.prefix}
                    precision={card.decimals}
                    valueStyle={{ fontSize: '24px', fontWeight: 600 }}
                    formatter={
                      card.isToken
                        ? (v: string | number) => Number(v).toLocaleString()
                        : undefined
                    }
                  />
                </Card>
              </div>
            ))}
          </div>

          <Row gutter={[24, 24]} style={{ marginTop: 25 }}>
            <Col xs={24} lg={12}>
              <Card title="近30天 Token 使用趋势" className="h-full">
                {hasTokenData ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={dailyUsage.slice().reverse().slice(0, 30)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar
                        dataKey="tokens"
                        fill="#7c3aed"
                        radius={[4, 4, 0, 0]}
                        name="Token"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty description="暂无数据" />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card title="费用趋势" className="h-full">
                {hasCostData ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={dailyUsage.slice().reverse().slice(0, 30)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="cost"
                        stroke="#f59e0b"
                        fill="#f59e0b"
                        fillOpacity={0.2}
                        name="费用"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty description="暂无数据" />
                )}
              </Card>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
