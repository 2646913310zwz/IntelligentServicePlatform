import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const IntegrationModule: RouteConfig = {
  path: '/integration',
  component: () => import('../../pages/integration/IntegrationPage'),
  meta: {
    title: '集成管理',
    icon: 'LinkOutlined',
    rank: RouteRank.Integration,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default IntegrationModule;
