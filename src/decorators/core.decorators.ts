import 'reflect-metadata';
import type { Type } from '../interfaces/type.interface';
import type { ModuleMetadata } from '../interfaces/module.interface';
import type { InjectionToken } from '../interfaces/type.interface';
import { ParamType, getParamMetadata } from './params.decorator';
import { VERSION_METADATA, type VersionValue } from './version.decorator';

const ROUTE_PARAMS_KEY = 'orbit:route:params';

export const COMMON_METADATA_KEYS = {
  INJECTABLE: 'orbit:injectable',
  SCOPE: 'orbit:scope',
  CONTROLLER: 'orbit:controller',
  CONTROLLER_HOST: 'orbit:controller:host',
  MODULE: 'orbit:module',
  MODULE_GLOBAL: 'orbit:module:global',
  MODULE_IMPORTS: 'orbit:module:imports',
  MODULE_CONTROLLERS: 'orbit:module:controllers',
  MODULE_PROVIDERS: 'orbit:module:providers',
  MODULE_EXPORTS: 'orbit:module:exports',
  ROUTE_PATH: 'orbit:route:path',
  ROUTE_METHOD: 'orbit:route:method',
  INJECT_TOKEN: 'orbit:inject:token',
  OPTIONAL: 'orbit:optional',
} as const;

export interface ControllerOptions {
  /** Route prefix, e.g. `'users'` or `'api/users'`. */
  path?: string;
  /** Required Host header (exact match or `*.example.com` wildcard). */
  host?: string | string[];
  /**
   * API version(s) handled by every route in this controller. A handler-level
   * `@Version()` overrides it. Requires `app.enableVersioning()`.
   */
  version?: VersionValue;
}

/**
 * Marks a class as a controller. Writes the same metadata as
 * `@galaxy-stack/orbit-core`'s decorator, so classes may import it from either package.
 */
export function Controller(prefixOrOptions: string | ControllerOptions = ''): ClassDecorator {
  return (target: Function) => {
    const options: ControllerOptions = typeof prefixOrOptions === 'string'
      ? { path: prefixOrOptions }
      : prefixOrOptions || {};

    Reflect.defineMetadata(COMMON_METADATA_KEYS.INJECTABLE, true, target);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.CONTROLLER, options.path ?? '', target);
    if (options.host !== undefined) {
      Reflect.defineMetadata(COMMON_METADATA_KEYS.CONTROLLER_HOST, options.host, target);
    }
    if (options.version !== undefined) {
      Reflect.defineMetadata(VERSION_METADATA, options.version, target);
    }
  };
}

export function Module(metadata: ModuleMetadata): ClassDecorator {
  return (target: Function) => {
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE, true, target);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_IMPORTS, metadata.imports || [], target);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_CONTROLLERS, metadata.controllers || [], target);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_PROVIDERS, metadata.providers || [], target);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_EXPORTS, metadata.exports || [], target);
    if (metadata.global) {
      Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_GLOBAL, true, target);
    }
  };
}

/**
 * Marks a module as global; equivalent to `@Module({ global: true })`.
 * Providers exported by the module become available everywhere.
 */
export function Global(): ClassDecorator {
  return (target: Function) => {
    Reflect.defineMetadata(COMMON_METADATA_KEYS.MODULE_GLOBAL, true, target);
  };
}

export function Inject(token: InjectionToken): ParameterDecorator {
  return (target: Object, _propertyKey: string | symbol | undefined, parameterIndex: number) => {
    const existingTokens = Reflect.getMetadata(COMMON_METADATA_KEYS.INJECT_TOKEN, target) || {};
    existingTokens[parameterIndex] = token;
    Reflect.defineMetadata(COMMON_METADATA_KEYS.INJECT_TOKEN, existingTokens, target);
  };
}

export function Optional(): ParameterDecorator {
  return (target: Object, _propertyKey: string | symbol | undefined, parameterIndex: number) => {
    const existingOptional: number[] = Reflect.getMetadata(COMMON_METADATA_KEYS.OPTIONAL, target) || [];
    existingOptional.push(parameterIndex);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.OPTIONAL, existingOptional, target);
  };
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS' | 'ALL';

function createRouteDecorator(method: HttpMethod) {
  return (path: string = ''): MethodDecorator => {
    return (target: Object, propertyKey: string | symbol, descriptor: PropertyDescriptor) => {
      Reflect.defineMetadata(COMMON_METADATA_KEYS.ROUTE_PATH, path, target, propertyKey);
      Reflect.defineMetadata(COMMON_METADATA_KEYS.ROUTE_METHOD, method, target, propertyKey);
      return descriptor;
    };
  };
}

export const Get = createRouteDecorator('GET');
export const Post = createRouteDecorator('POST');
export const Put = createRouteDecorator('PUT');
export const Patch = createRouteDecorator('PATCH');
export const Delete = createRouteDecorator('DELETE');
export const Head = createRouteDecorator('HEAD');
export const Options = createRouteDecorator('OPTIONS');
export const All = createRouteDecorator('ALL');

/**
 * Extract the named route parameter from the matched path params or the raw
 * request URL host (NestJS-compatible).
 */
export function HostParam(property?: string): ParameterDecorator {
  return (target: Object, propertyKey: string | symbol | undefined, parameterIndex: number) => {
    if (!propertyKey) return;
    const existingParams: any[] = Reflect.getMetadata(ROUTE_PARAMS_KEY, target, propertyKey) || [];
    const paramTypes = Reflect.getMetadata('design:paramtypes', target, propertyKey);
    const metatype = Array.isArray(paramTypes) ? paramTypes[parameterIndex] : undefined;
    existingParams.push({
      type: ParamType.CUSTOM,
      data: property,
      index: parameterIndex,
      hostParam: true,
      ...(metatype !== undefined ? { metatype } : {}),
    });
    Reflect.defineMetadata(ROUTE_PARAMS_KEY, existingParams, target, propertyKey);
  };
}

/** Read all route parameter metadata from a controller prototype method. */
export function getRouteParamMetadata(target: Object, methodName: string | symbol) {
  return getParamMetadata(target, methodName);
}