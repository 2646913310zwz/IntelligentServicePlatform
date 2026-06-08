import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const CostModule: RouteConfig = {
  path: '/cost',
  component: () => import('../../pages/cost/CostPage'),
  meta: {
    title: '费用管理',
    icon: 'DollarOutlined',
    rank: RouteRank.Cost,
    roles: ['admin'],
    keepAlive: true,
  },
};

export default CostModule;
