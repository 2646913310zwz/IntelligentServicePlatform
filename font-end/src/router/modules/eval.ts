import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const EvalModule: RouteConfig = {
  path: '/eval',
  component: () => import('../../pages/eval/EvalPage'),
  meta: {
    title: '评估系统',
    icon: 'DashboardOutlined',
    rank: RouteRank.Eval,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default EvalModule;
