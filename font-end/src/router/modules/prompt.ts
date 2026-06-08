import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const PromptModule: RouteConfig = {
  path: '/prompt',
  component: () => import('../../pages/prompt/PromptPage'),
  meta: {
    title: '提示词管理',
    icon: 'FileTextOutlined',
    rank: RouteRank.Prompt,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default PromptModule;
