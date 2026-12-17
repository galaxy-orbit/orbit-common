import type { Type, InjectionToken } from './type.interface';

export type ModuleImport = Type | DynamicModule | ForwardReference | (() => Type | DynamicModule);

export interface ModuleMetadata {
  imports?: ModuleImport[];
  controllers?: Type[];
  providers?: any[];
  exports?: (InjectionToken | any)[];
  global?: boolean;
}

export interface DynamicModule extends ModuleMetadata {
  module: Type;
  global?: boolean;
}

export interface ForwardReference<T = any> {
  forwardRef: () => T;
}

export function forwardRef<T>(fn: () => T): ForwardReference<T> {
  return { forwardRef: fn };
}

export function isForwardReference<T = any>(ref: any): ref is ForwardReference<T> {
  return !!ref && typeof ref === 'object' && 'forwardRef' in ref;
}
