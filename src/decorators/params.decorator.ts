import 'reflect-metadata';
import type { Type } from '../interfaces/type.interface';
import type { PipeTransform } from './use-pipes.decorator';

const ROUTE_PARAMS_KEY = 'orbit:route:params';

export enum ParamType {
  BODY = 'body',
  QUERY = 'query',
  PARAM = 'param',
  HEADERS = 'headers',
  REQUEST = 'request',
  RESPONSE = 'response',
  IP = 'ip',
  SESSION = 'session',
  FILE = 'file',
  FILES = 'files',
  CUSTOM = 'custom',
}

/** Factory invoked for parameters declared with `createParamDecorator`. */
export type ParamDecoratorFactory<T = any> = (data: any, ctx: any) => T;

/** A pipe class or pipe instance attached directly to a parameter decorator. */
export type ParamPipe = Type<PipeTransform> | PipeTransform;

export interface ParamMetadata {
  type: ParamType;
  data?: any;
  index: number;
  /** Parameter type from `design:paramtypes` when available. */
  metatype?: any;
  /** Present only for parameters created with `createParamDecorator`. */
  factory?: ParamDecoratorFactory;
  /** True for `@HostParam()` parameters (resolved from the Host header). */
  hostParam?: boolean;
  /** Pipes declared inline, e.g. `@Param('id', ParseIntPipe)`. */
  pipes?: ParamPipe[];
}

function pushParamMetadata(
  target: Object,
  propertyKey: string | symbol,
  parameterIndex: number,
  entry: ParamMetadata
): void {
  const existingParams: ParamMetadata[] =
    Reflect.getMetadata(ROUTE_PARAMS_KEY, target, propertyKey) || [];
  existingParams.push(entry);
  Reflect.defineMetadata(ROUTE_PARAMS_KEY, existingParams, target, propertyKey);
}

function readDesignParamType(target: Object, propertyKey: string | symbol, index: number): any {
  const paramTypes = Reflect.getMetadata('design:paramtypes', target, propertyKey);
  return Array.isArray(paramTypes) ? paramTypes[index] : undefined;
}

function builtinParamDecorator(type: ParamType) {
  return (data?: any, ...pipes: ParamPipe[]): ParameterDecorator => {
    return (target: Object, propertyKey: string | symbol | undefined, parameterIndex: number) => {
      if (!propertyKey) return;
      const metatype = readDesignParamType(target, propertyKey, parameterIndex);
      pushParamMetadata(target, propertyKey, parameterIndex, {
        type,
        data,
        index: parameterIndex,
        ...(metatype !== undefined ? { metatype } : {}),
        ...(pipes.length > 0 ? { pipes } : {}),
      });
    };
  };
}

/**
 * Create a custom parameter decorator.
 *
 * The factory receives the value passed to the decorator (`@CurrentUser()` or
 * `@CurrentUser('id')`) plus the request execution context.
 */
export function createParamDecorator<T = any>(
  factory: ParamDecoratorFactory<T>
): (data?: any, ...pipes: ParamPipe[]) => ParameterDecorator {
  return (data?: any, ...pipes: ParamPipe[]): ParameterDecorator => {
    return (target: Object, propertyKey: string | symbol | undefined, parameterIndex: number) => {
      if (!propertyKey) return;
      const metatype = readDesignParamType(target, propertyKey, parameterIndex);
      pushParamMetadata(target, propertyKey, parameterIndex, {
        type: ParamType.CUSTOM,
        data,
        index: parameterIndex,
        factory,
        ...(metatype !== undefined ? { metatype } : {}),
        ...(pipes.length > 0 ? { pipes } : {}),
      });
    };
  };
}

export const Body = builtinParamDecorator(ParamType.BODY);
export const Query = builtinParamDecorator(ParamType.QUERY);
export const Param = builtinParamDecorator(ParamType.PARAM);
export const Headers = builtinParamDecorator(ParamType.HEADERS);
export const Req = builtinParamDecorator(ParamType.REQUEST);
export const Request = Req;
/** Alias matching NestJS naming. */
export const Res = builtinParamDecorator(ParamType.RESPONSE);
export const Response = Res;
export const Ip = builtinParamDecorator(ParamType.IP);
export const Session = builtinParamDecorator(ParamType.SESSION);
export const UploadedFile = builtinParamDecorator(ParamType.FILE);
export const UploadedFiles = builtinParamDecorator(ParamType.FILES);

export function getParamMetadata(target: Object, propertyKey: string | symbol): ParamMetadata[] {
  return Reflect.getMetadata(ROUTE_PARAMS_KEY, target, propertyKey) || [];
}
