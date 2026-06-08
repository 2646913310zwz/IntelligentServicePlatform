import type { RouteConfig } from '../types';
import { RouteRank } from '../enums';

const WorkflowModule: RouteConfig = {
  path: '/workflow',
  component: () => import('../../pages/workflow/WorkflowPage'),
  meta: {
    title: '工作流',
    icon: 'BranchesOutlined',
    rank: RouteRank.Workflow,
    roles: ['admin', 'developer'],
    keepAlive: true,
  },
};

export default WorkflowModule;
