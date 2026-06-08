import { Tooltip, Button, type ButtonProps } from 'antd';
import { useAuthStore } from '../../store/authStore';
import { checkButtonPermission } from '../../router';

interface PermissionButtonProps extends ButtonProps {
  auths?: string[];
  fallback?: React.ReactNode;
  tooltip?: string;
}

export function PermissionButton({ auths, children, fallback, tooltip, ...props }: PermissionButtonProps) {
  const user = useAuthStore((s) => s.user);
  const hasPermission = checkButtonPermission(auths || [], user?.auths);

  if (!hasPermission) {
    if (fallback) return <>{fallback}</>;
    if (tooltip) {
      return (
        <Tooltip title={tooltip}>
          <Button disabled {...props}>
            {children}
          </Button>
        </Tooltip>
      );
    }
    return <Button disabled {...props}>{children}</Button>;
  }

  return <Button {...props}>{children}</Button>;
}

interface PermissionWrapperProps {
  auths?: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function PermissionWrapper({ auths, children, fallback }: PermissionWrapperProps) {
  const user = useAuthStore((s) => s.user);
  const hasPermission = checkButtonPermission(auths || [], user?.auths);

  if (!hasPermission) {
    return <>{fallback || null}</>;
  }

  return <>{children}</>;
}
