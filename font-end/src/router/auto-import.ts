import { lazy } from 'react';
import type { RouteConfig, LazyComponentFactory } from './types';

const moduleFiles = import.meta.glob<{ default: RouteConfig }>('./modules/*.ts', { eager: true });

export const staticRoutes: RouteConfig[] = Object.values(moduleFiles)
  .map((mod) => {
    const route = mod.default;
    if (route.component && typeof route.component === 'function') {
      return {
        ...route,
        component: lazy(route.component as LazyComponentFactory),
      };
    }
    return route;
  })
  .sort((a, b) => (a.meta.rank ?? 999) - (b.meta.rank ?? 999));

export function getRouteByPath(path: string): RouteConfig | undefined {
  return staticRoutes.find((route) => route.path === path);
}

export function getAllRoutePaths(): string[] {
  return staticRoutes.map((route) => route.path);
}
