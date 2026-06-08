import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const DashboardModule: RouteConfig = {
  path: '/dashboard',
  component: () => import('../../pages/dashboard/DashboardPage'),
  meta: {
    title: '仪表盘',
    icon: 'DashboardOutlined',
    rank: RouteRank.Dashboard,
    roles: ['admin', 'user', 'developer'],
    affix: true,
    keepAlive: true,
  },
};

export default DashboardModule;
