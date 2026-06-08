import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const MemoryModule: RouteConfig = {
  path: '/memory',
  component: () => import('../../pages/memory/MemoryPage'),
  meta: {
    title: '记忆管理',
    icon: 'ClockCircleOutlined',
    rank: RouteRank.Memory,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default MemoryModule;
