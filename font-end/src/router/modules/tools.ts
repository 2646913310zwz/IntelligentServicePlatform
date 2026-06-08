import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const ToolsModule: RouteConfig = {
  path: '/tools',
  component: () => import('../../pages/tools/ToolsPage'),
  meta: {
    title: '工具集',
    icon: 'ToolOutlined',
    rank: RouteRank.Tools,
    roles: ['admin', 'user', 'developer'],
    keepAlive: true,
  },
};

export default ToolsModule;
