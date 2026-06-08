import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const AgentModule: RouteConfig = {
  path: '/agent',
  component: () => import('../../pages/agent/AgentPage'),
  meta: {
    title: '智能体管理',
    icon: 'RobotOutlined',
    rank: RouteRank.Agent,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default AgentModule;
