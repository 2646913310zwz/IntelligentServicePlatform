import type { RouteConfig, DynamicRouteData, RouteCache } from './types';
import { ROUTE_CACHE_KEY, CACHE_EXPIRY } from '../constants/cache';

export function cacheRoutes(routes: DynamicRouteData[]): void {
  const cache: RouteCache = {
    routes,
    timestamp: Date.now(),
  };
  try {
    localStorage.setItem(ROUTE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    console.warn('Failed to cache routes');
  }
}

export function getCachedRoutes(): DynamicRouteData[] | null {
  try {
    const raw = localStorage.getItem(ROUTE_CACHE_KEY);
    if (!raw) return null;

    const cache: RouteCache = JSON.parse(raw);
    const isExpired = Date.now() - cache.timestamp > CACHE_EXPIRY;
    if (isExpired) {
      localStorage.removeItem(ROUTE_CACHE_KEY);
      return null;
    }
    return cache.routes;
  } catch {
    return null;
  }
}

export function clearRouteCache(): void {
  localStorage.removeItem(ROUTE_CACHE_KEY);
}

export function resolveComponent(path: string): RouteConfig['component'] {
  const pagePath = path.replace(/^\//, '');
  const viewsPath = `../../pages/${pagePath}/${pagePath.charAt(0).toUpperCase() + pagePath.slice(1)}Page`;

  return async () => {
    try {
      return await import(`${viewsPath}`);
    } catch {
      const fallback = await import('../pages/dashboard/DashboardPage');
      return fallback;
    }
  };
}

export function convertDynamicRoute(dynamicRoute: DynamicRouteData): RouteConfig {
  return {
    path: dynamicRoute.path,
    name: dynamicRoute.name,
    redirect: dynamicRoute.children?.[0]?.path,
    component: dynamicRoute.component ? resolveComponent(dynamicRoute.component) : undefined,
    meta: {
      title: dynamicRoute.title,
      icon: dynamicRoute.icon,
      rank: dynamicRoute.rank,
      roles: dynamicRoute.roles,
      auths: dynamicRoute.auths,
      hidden: dynamicRoute.hidden,
      keepAlive: true,
    },
    children: dynamicRoute.children?.map(convertDynamicRoute),
  };
}

export function mergeRoutes(staticRts: RouteConfig[], dynamicRts: RouteConfig[]): RouteConfig[] {
  const merged = [...staticRts];
  const existingPaths = new Set(staticRts.map((r) => r.path));

  for (const dynamicRoute of dynamicRts) {
    if (!existingPaths.has(dynamicRoute.path)) {
      merged.push(dynamicRoute);
    }
  }

  return merged.sort((a, b) => (a.meta.rank ?? 999) - (b.meta.rank ?? 999));
}
