import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const ChatModule: RouteConfig = {
  path: '/chat',
  component: () => import('../../pages/chat/ChatPage'),
  meta: {
    title: '智能对话',
    icon: 'MessageOutlined',
    rank: RouteRank.Chat,
    roles: ['admin', 'user', 'developer'],
    keepAlive: true,
  },
};

export default ChatModule;
