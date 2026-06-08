import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const SafetyModule: RouteConfig = {
  path: '/safety',
  component: () => import('../../pages/safety/SafetyPage'),
  meta: {
    title: '安全防护',
    icon: 'SafetyCertificateOutlined',
    rank: RouteRank.Safety,
    roles: ['admin'],
    keepAlive: true,
  },
};

export default SafetyModule;
