import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const KnowledgeModule: RouteConfig = {
  path: '/knowledge',
  component: () => import('../../pages/knowledge/KnowledgePage'),
  meta: {
    title: '知识库',
    icon: 'BookOutlined',
    rank: RouteRank.Knowledge,
    roles: ['admin', 'user', 'developer'],
    keepAlive: true,
  },
};

export default KnowledgeModule;
