import type { Type } from './type.interface';

/**
 * Class-based middleware contract (NestJS-compatible).
 */
export interface NestMiddleware {
  use(request: any, next: () => Promise<any>): any;
}

export interface RouteInfo {
  path: string;
  method?: string | string[];
}

export type RouteInfoOrController = string | RouteInfo | Type | (string | RouteInfo | Type)[];

export interface MiddlewareConfigProxy {
  forRoutes(...routes: RouteInfoOrController[]): MiddlewareConsumer;
  exclude(...routes: RouteInfoOrController[]): MiddlewareConfigProxy;
}

export interface MiddlewareConsumer {
  apply(...middlewares: any[]): MiddlewareConfigProxy;
}

export interface NestModule {
  configure(consumer: MiddlewareConsumer): void | Promise<void>;
}
