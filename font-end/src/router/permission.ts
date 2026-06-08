import { staticRoutes } from './auto-import';
import type { RoleType } from './enums';

export function checkRoutePermission(path: string, userRole: string): boolean {
  const route = staticRoutes.find((r) => r.path === path);
  if (!route || !route.meta.roles) return true;
  return route.meta.roles.includes(userRole as RoleType);
}

export function checkButtonPermission(auths: string[], userAuths?: string[]): boolean {
  if (!auths || auths.length === 0) return true;
  if (!userAuths) return false;
  return auths.some((auth) => userAuths.includes(auth));
}
