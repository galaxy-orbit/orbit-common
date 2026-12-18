import 'reflect-metadata';

export const VERSION_METADATA = 'versioning:version';
export const VERSION_NEUTRAL = Symbol('VERSION_NEUTRAL');

export type VersionValue =
  | string
  | typeof VERSION_NEUTRAL
  | Array<string | typeof VERSION_NEUTRAL>;

/**
 * Declare the API version(s) a controller or route handler responds to.
 * Read by `VersioningManager` in `@galaxy-stack/orbit-core`.
 */
export function Version(version: VersionValue): MethodDecorator & ClassDecorator {
  return (target: any, propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => {
    if (descriptor?.value) {
      Reflect.defineMetadata(VERSION_METADATA, version, descriptor.value);
    } else {
      Reflect.defineMetadata(VERSION_METADATA, version, target);
    }
    return descriptor as any;
  };
}
