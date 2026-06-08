import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Form, Input, Button, Card, message, Typography } from 'antd';
import { UserOutlined, LockOutlined, RobotOutlined, MailOutlined, TeamOutlined } from '@ant-design/icons';
import { useAuthStore } from '../../store/authStore';

const { Title, Text } = Typography;

export default function RegisterPage() {
  const [loading, setLoading] = useState(false);
  const register = useAuthStore((s) => s.register);
  const navigate = useNavigate();

  const handleSubmit = async (values: {
    username: string;
    email: string;
    password: string;
    display_name: string;
    organization_name: string;
  }) => {
    setLoading(true);
    try {
      await register(values);
      message.success('注册成功');
      navigate('/dashboard', { replace: true });
    } catch {
      message.error('注册失败，请检查填写信息');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-600 via-primary-500 to-purple-600 p-4">
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
      </div>

      <Card
        className="w-full max-w-lg shadow-2xl relative z-10"
        bordered={false}
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-700 rounded-2xl mb-4 shadow-lg">
            <RobotOutlined className="text-white text-3xl" />
          </div>
          <Title level={3} className="!mb-2">创建账号</Title>
          <Text type="secondary">注册您的企业 AI 平台账号</Text>
        </div>

        <Form
          name="register"
          onFinish={handleSubmit}
          layout="vertical"
          size="large"
          requiredMark={false}
        >
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="username"
              rules={[{ required: true, message: '请输入用户名' }]}
            >
              <Input
                prefix={<UserOutlined className="text-gray-400" />}
                placeholder="用户名"
              />
            </Form.Item>

            <Form.Item
              name="display_name"
              rules={[{ required: true, message: '请输入显示名称' }]}
            >
              <Input
                prefix={<UserOutlined className="text-gray-400" />}
                placeholder="显示名称"
              />
            </Form.Item>
          </div>

          <Form.Item
            name="email"
            rules={[
              { required: true, message: '请输入邮箱' },
              { type: 'email', message: '请输入有效的邮箱地址' },
            ]}
          >
            <Input
              prefix={<MailOutlined className="text-gray-400" />}
              placeholder="请输入邮箱"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码' },
              { min: 8, message: '密码至少8位' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined className="text-gray-400" />}
              placeholder="8位以上密码"
            />
          </Form.Item>

          <Form.Item
            name="organization_name"
            rules={[{ required: true, message: '请输入企业名称' }]}
          >
            <Input
              prefix={<TeamOutlined className="text-gray-400" />}
              placeholder="您的企业或团队名称"
            />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              className="h-12 text-base font-medium mt-4"
            >
              注册
            </Button>
          </Form.Item>
        </Form>

        <div className="text-center mt-4">
          <Text type="secondary">
            已有账号？
            <Link to="/login" className="text-primary-600 hover:text-primary-700 font-medium ml-1">
              返回登录
            </Link>
          </Text>
        </div>
      </Card>
    </div>
  );
}
