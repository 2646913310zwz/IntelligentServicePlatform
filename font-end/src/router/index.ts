export { staticRoutes, getRouteByPath, getAllRoutePaths } from './auto-import';
export {
  cacheRoutes,
  getCachedRoutes,
  clearRouteCache,
  resolveComponent,
  convertDynamicRoute,
  mergeRoutes,
} from './dynamic';
export {
  buildRouteTree,
  flattenTree,
  filterRoutesByRole,
  filterMenuTree,
} from './utils';
export { ProtectedRoute } from './guard';
export { checkRoutePermission, checkButtonPermission } from './permission';
export { RoleType, RouteRank } from './enums';
export type { RouteConfig, RouteMeta, RouteTreeNode, DynamicRouteData, RouteCache } from './types';
