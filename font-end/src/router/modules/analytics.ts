import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const AnalyticsModule: RouteConfig = {
  path: '/analytics',
  component: () => import('../../pages/analytics/AnalyticsPage'),
  meta: {
    title: '数据分析',
    icon: 'BarChartOutlined',
    rank: RouteRank.Analytics,
    roles: ['admin'],
    keepAlive: true,
  },
};

export default AnalyticsModule;
