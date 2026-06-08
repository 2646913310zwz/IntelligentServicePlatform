import type { ComponentType } from 'react';
import { useState, useMemo, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Typography, Badge, Button, theme, Spin } from 'antd';
import * as Icons from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { staticRoutes, buildRouteTree, filterMenuTree } from '../../router';
import type { MenuProps } from 'antd';
import type { RouteTreeNode } from '../../router/types';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

function renderIcon(iconName?: string) {
  if (!iconName) return null;
  const IconComponent = (Icons as unknown as Record<string, ComponentType>)[iconName];
  return IconComponent ? <IconComponent /> : null;
}

function buildMenuItems(routes: RouteTreeNode[]): MenuProps['items'] {
  return routes
    .filter((route) => !route.meta.hidden)
    .map((route) => ({
      key: route.path,
      icon: renderIcon(route.meta.icon),
      label: route.meta.title,
      children: route.children && route.children.length > 0 ? buildMenuItems(route.children) : undefined,
    }));
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const { token } = theme.useToken();

  const menuTree = useMemo(() => {
    const tree = buildRouteTree(staticRoutes);
    if (user?.role) {
      return filterMenuTree(tree, user.role);
    }
    return tree;
  }, [user]);

  const menuItems = useMemo(() => buildMenuItems(menuTree), [menuTree]);

  const currentTitle = useMemo(() => {
    const currentRoute = staticRoutes.find((r) => r.path === location.pathname);
    return currentRoute?.meta.title || '仪表盘';
  }, [location.pathname]);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const handleMenuClick: MenuProps['onClick'] = ({ key }) => {
    navigate(key);
  };

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <Icons.UserOutlined />,
      label: '个人资料',
      onClick: () => navigate('/profile'),
    },
    {
      key: 'settings',
      icon: <Icons.SettingOutlined />,
      label: '系统设置',
      onClick: () => navigate('/settings'),
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <Icons.LogoutOutlined />,
      label: '退出登录',
      danger: true,
      onClick: () => logout(),
    },
  ];

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
        <Spin size="large" description="加载中..." />
      </div>
    );
  }

  return (
    <Layout className="h-screen w-screen overflow-hidden">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        className="shadow-lg"
        theme="light"
        width={240}
      >
        <div
          className="flex items-center gap-3 h-16 px-4 border-b border-gray-100"
          style={{ background: `linear-gradient(135deg, ${token.colorPrimary}, ${token.colorPrimaryHover})` }}
        >
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0">
            <Icons.RobotOutlined className="text-white text-xl" />
          </div>
          {!collapsed && (
            <span className="text-white font-bold text-base whitespace-nowrap">AI 智能平台</span>
          )}
        </div>

        <Menu
          theme="light"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={handleMenuClick}
          className="border-r-0 h-[calc(100vh-64px)] overflow-y-auto"
        />
      </Sider>

      <Layout className="ml-1">
        <Header
          className="px-6 flex items-center justify-between shadow-sm"
          style={{ background: token.colorBgContainer, padding: '0 24px' }}
        >
          <div className="flex items-center gap-4">
            <Button
              type="text"
              icon={collapsed ? <Icons.MenuUnfoldOutlined /> : <Icons.MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="text-lg w-10 h-10 flex items-center justify-center"
            />
            <Text className="text-lg font-medium text-gray-800">
              {currentTitle}
            </Text>
          </div>

          <div className="flex items-center gap-4">
            <Badge count={3} size="small">
              <Button
                type="text"
                icon={<Icons.BellOutlined className="text-lg" />}
                className="w-10 h-10 flex items-center justify-center"
              />
            </Badge>

            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow>
              <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 px-3 py-2 rounded-lg transition-colors">
                <Avatar
                  size="small"
                  icon={<Icons.UserOutlined />}
                  src={user?.avatar_url}
                  style={{ backgroundColor: token.colorPrimary }}
                />
                <span className="text-gray-700">{user?.display_name || user?.username}</span>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content
          className="m-6 overflow-auto flex flex-col"
          style={{
            background: token.colorBgContainer,
            minHeight: 'calc(100vh - 144px)',
            padding: 32,
          }}
        >
          {children}
        </Content>
      </Layout>
    </Layout>
  );
}
