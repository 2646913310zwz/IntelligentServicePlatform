import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const MarketplaceModule: RouteConfig = {
  path: '/marketplace',
  component: () => import('../../pages/marketplace/MarketplacePage'),
  meta: {
    title: '模板市场',
    icon: 'ShopOutlined',
    rank: RouteRank.Marketplace,
    roles: ['admin', 'user', 'developer'],
    keepAlive: true,
  },
};

export default MarketplaceModule;
