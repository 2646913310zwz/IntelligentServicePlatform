import {
  DatabaseOutlined,
  GlobalOutlined,
  MailOutlined,
  FileTextOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import type { ReactNode } from 'react';

export const TOOL_TYPE_CONFIG: Record<string, { icon: ReactNode; label: string; color: string }> = {
  sql_query: { icon: <DatabaseOutlined />, label: 'SQL 查询', color: 'blue' },
  http_api: { icon: <GlobalOutlined />, label: 'HTTP API', color: 'green' },
  email: { icon: <MailOutlined />, label: '邮件发送', color: 'orange' },
  ticket: { icon: <FileTextOutlined />, label: '工单创建', color: 'purple' },
  custom: { icon: <SettingOutlined />, label: '自定义', color: 'default' },
};
