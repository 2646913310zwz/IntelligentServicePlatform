import type { ComponentType, LazyExoticComponent } from 'react';
import type { RoleType } from './enums';

export interface RouteMeta {
  title: string;
  icon?: string;
  rank?: number;
  roles?: RoleType[] | string[];
  auths?: string[];
  keepAlive?: boolean;
  hidden?: boolean;
  affix?: boolean;
}

export type LazyComponentFactory = () => Promise<{ default: ComponentType<Record<string, unknown>> }>;

export interface RouteConfig {
  path: string;
  name?: string;
  redirect?: string;
  component?: LazyExoticComponent<ComponentType<Record<string, unknown>>> | LazyComponentFactory;
  meta: RouteMeta;
  children?: RouteConfig[];
}

export interface RouteTreeNode extends RouteConfig {
  id: string;
  parentId?: string;
  children?: RouteTreeNode[];
}

export interface DynamicRouteData {
  path: string;
  name?: string;
  title: string;
  icon?: string;
  rank?: number;
  roles?: RoleType[];
  auths?: string[];
  component?: string;
  children?: DynamicRouteData[];
  hidden?: boolean;
}

export type RouteCache = {
  routes: DynamicRouteData[];
  timestamp: number;
};
