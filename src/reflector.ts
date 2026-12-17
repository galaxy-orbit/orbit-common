import 'reflect-metadata';
import type { Type } from './interfaces/type.interface';

const KEYS = {
  INJECTABLE: 'orbit:injectable',
  CONTROLLER: 'orbit:controller',
  CONTROLLER_HOST: 'orbit:controller:host',
  MODULE: 'orbit:module',
  PARAM_TYPES: 'design:paramtypes',
  INJECT_TOKEN: 'orbit:inject:token',
} as const;

/**
 * Metadata accessor injectable into guards, interceptors, pipes and filters.
 *
 * Supports both the NestJS-style instance API (`get`, `getAll`,
 * `getAllAndOverride`, `getAllAndMerge`) and Orbit's historical static helpers
 * used by the container, scanner and route explorer.
 */
export class Reflector {
  get<T = any>(metadataKey: any, target: any): T | undefined {
    return Reflect.getMetadata(metadataKey, target);
  }

  getAll<T = any>(metadataKey: any, targets: any[]): T[] {
    const values: T[] = [];
    for (const target of targets) {
      const value = this.get<T>(metadataKey, target);
      if (value !== undefined) values.push(value);
    }
    return values;
  }

  getAllAndOverride<T = any>(metadataKey: any, targets: any[]): T | undefined {
    for (const target of targets) {
      const value = this.get<T>(metadataKey, target);
      if (value !== undefined) return value;
    }
    return undefined;
  }

  getAllAndMerge<T = any>(metadataKey: any, targets: any[]): T[] {
    const result: T[] = [];
    for (const target of targets) {
      const value = this.get<any>(metadataKey, target);
      if (value === undefined) continue;
      if (Array.isArray(value)) result.push(...value);
      else result.push(value);
    }
    return result;
  }

  static getMetadata<T = any>(key: string, target: object): T | undefined {
    return Reflect.getMetadata(key, target);
  }

  static getOwnMetadata<T = any>(key: string, target: object): T | undefined {
    return Reflect.getOwnMetadata(key, target);
  }

  static defineMetadata(key: string, value: unknown, target: object): void {
    Reflect.defineMetadata(key, value, target);
  }

  static hasMetadata(key: string, target: object): boolean {
    return Reflect.hasMetadata(key, target);
  }

  static getConstructorParams<T = unknown>(target: Type<T>): Type[] {
    return Reflect.getMetadata(KEYS.PARAM_TYPES, target) || [];
  }

  static isInjectable(target: Function): boolean {
    return Reflect.hasMetadata(KEYS.INJECTABLE, target);
  }

  static isController(target: Type): boolean {
    return Reflect.hasMetadata(KEYS.CONTROLLER, target);
  }

  static isModule(target: Type): boolean {
    return Reflect.hasMetadata(KEYS.MODULE, target);
  }

  static getControllerPath(target: Type): string {
    const value = Reflect.getMetadata(KEYS.CONTROLLER, target);
    if (typeof value === 'string') return value;
    if (value && typeof value === 'object' && typeof value.path === 'string') return value.path;
    return '';
  }

  static getControllerHost(target: Type): string | string[] | undefined {
    const explicit = Reflect.getMetadata(KEYS.CONTROLLER_HOST, target);
    if (explicit !== undefined) return explicit;
    const value = Reflect.getMetadata(KEYS.CONTROLLER, target);
    if (value && typeof value === 'object') return value.host;
    return undefined;
  }

  static getInjectionToken(target: Type, index: number): string | symbol | Type | undefined {
    const tokens = Reflect.getMetadata(KEYS.INJECT_TOKEN, target) || {};
    return tokens[index];
  }

  static getAllMethodMetadata<T>(
    key: string,
    target: object
  ): Map<string | symbol, T> {
    const result = new Map<string | symbol, T>();
    const prototype = (target as any).prototype || target;

    const methodNames = Object.getOwnPropertyNames(prototype).filter(
      name => name !== 'constructor' && typeof prototype[name] === 'function'
    );

    for (const methodName of methodNames) {
      // Support both property metadata (Reflect.defineMetadata(key, value, proto, name))
      // and handler-function metadata (@SetMetadata / @Version write to descriptor.value).
      const metadata = Reflect.getMetadata(key, prototype, methodName)
        ?? Reflect.getMetadata(key, prototype[methodName]);
      if (metadata !== undefined) {
        result.set(methodName, metadata);
      }
    }

    return result;
  }
}

// Allow the container to resolve an injectable Reflector instance on demand.
Reflect.defineMetadata(KEYS.INJECTABLE, true, Reflector);
