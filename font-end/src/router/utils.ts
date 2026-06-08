import type { RouteConfig, RouteTreeNode } from './types';
import type { RoleType } from './enums';

export function buildRouteTree(routes: RouteConfig[]): RouteTreeNode[] {
  const tree: RouteTreeNode[] = [];
  const pathMap = new Map<string, RouteTreeNode>();

  const sortedRoutes = [...routes].sort((a, b) => (a.meta.rank ?? 999) - (b.meta.rank ?? 999));

  for (const route of sortedRoutes) {
    if (route.meta.hidden) continue;

    const node: RouteTreeNode = {
      ...route,
      id: route.path,
      children: [],
    };

    const parentPath = getParentPath(route.path);
    if (parentPath && pathMap.has(parentPath)) {
      const parent = pathMap.get(parentPath)!;
      parent.children!.push(node);
    } else {
      tree.push(node);
    }

    pathMap.set(route.path, node);
  }

  return tree;
}

function getParentPath(path: string): string | null {
  const parts = path.split('/').filter(Boolean);
  if (parts.length <= 1) return null;
  return '/' + parts.slice(0, -1).join('/');
}

export function flattenTree(tree: RouteTreeNode[]): RouteConfig[] {
  const result: RouteConfig[] = [];

  function traverse(nodes: RouteTreeNode[]) {
    for (const node of nodes) {
      const { children, ...routeConfig } = node;
      result.push(routeConfig as RouteConfig);
      if (children?.length) {
        traverse(children);
      }
    }
  }

  traverse(tree);
  return result;
}

export function filterRoutesByRole(routes: RouteConfig[], userRole: string): RouteConfig[] {
  return routes.filter((route) => {
    if (!route.meta.roles) return true;
    return route.meta.roles.includes(userRole as RoleType);
  });
}

export function filterMenuTree(tree: RouteTreeNode[], userRole: string): RouteTreeNode[] {
  return tree
    .filter((node) => {
      if (!node.meta.roles) return true;
      return node.meta.roles.includes(userRole as RoleType);
    })
    .map((node) => ({
      ...node,
      children: node.children ? filterMenuTree(node.children, userRole) : [],
    }))
    .filter((node) => !node.children?.length || node.children.length > 0 || node.path.split('/').filter(Boolean).length <= 1);
}
